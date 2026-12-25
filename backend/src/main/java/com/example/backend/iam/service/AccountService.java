package com.example.backend.iam.service;

import com.example.backend.common.exception.ApiException;
import com.example.backend.common.exception.ConflictException;
import com.example.backend.common.exception.ResourceNotFoundException;
import com.example.backend.common.exception.ValidationException;
import com.example.backend.common.validation.VietnamesePhoneNumber;
import com.example.backend.iam.domain.AccountStatus;
import com.example.backend.iam.domain.UserRole;
import com.example.backend.iam.dto.AccountRequests;
import com.example.backend.iam.dto.AccountRequests.CreateReceptionist;
import com.example.backend.iam.dto.AccountRequests.Login;
import com.example.backend.iam.dto.AccountRequests.Register;
import com.example.backend.iam.dto.AccountRequests.UpdateProfile;
import com.example.backend.iam.dto.AuthResponse;
import com.example.backend.iam.dto.UserResponse;
import com.example.backend.iam.entity.UserAccount;
import com.example.backend.iam.repository.UserAccountRepository;
import com.example.backend.iam.security.JwtService;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@Profile("!health")
public class AccountService {

    private final UserAccountRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwt;
    private final LoginRateLimiter loginRateLimiter;
    private final Clock clock;
    private final String dummyHash;

    public AccountService(UserAccountRepository users, PasswordEncoder passwordEncoder, JwtService jwt,
                          LoginRateLimiter loginRateLimiter, Clock clock) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwt = jwt;
        this.loginRateLimiter = loginRateLimiter;
        this.clock = clock;
        this.dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @Transactional
    public AuthResponse register(Register request) {
        if (request.password() == null || !request.password().equals(request.confirmPassword())) {
            throw invalidField("confirmPassword", "Password confirmation must match");
        }
        return session(createAccount(request.email(), request.fullName(), request.phone(),
                request.password(), UserRole.CUSTOMER));
    }

    public AuthResponse login(Login request, String clientIp) {
        UserAccount user = loginRateLimiter.authenticate(clientIp, request.email(), () -> {
            UserAccount candidate = users.findByEmail(request.email()).orElse(null);
            boolean validPassword = validPassword(request.password());
            String password = validPassword ? request.password() : "";
            boolean hasPassword = candidate != null && candidate.getPasswordHash().length() == 60;
            String hash = hasPassword ? candidate.getPasswordHash() : dummyHash;
            boolean matches = passwordEncoder.matches(password, hash);
            if (validPassword && matches && hasPassword) {
                return candidate;
            }
            return null;
        });
        if (user == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "AUTH_INVALID_CREDENTIALS", "Invalid email or password");
        }
        if (user.getStatus() != AccountStatus.ACTIVE) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_LOCKED", "Account is locked");
        }
        return session(user);
    }

    public UserResponse me(long userId) {
        return UserResponse.from(requireActive(users.findById(userId).orElse(null)));
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public UserResponse lockCustomerForBooking(long userId) {
        UserAccount user = requireActive(users.findForUpdate(userId).orElse(null));
        if (user.getRole() != UserRole.CUSTOMER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCESS_DENIED", "Only customers can create reservations");
        }
        return UserResponse.from(user);
    }

    @Transactional
    public UserResponse updateProfile(long userId, UpdateProfile request) {
        UserAccount user = requireActive(users.findForUpdate(userId).orElse(null));
        user.updateProfile(request.fullName(), normalizePhone(request.phone()), request.preferredLanguage(), now());
        return UserResponse.from(user);
    }

    public List<UserResponse> listUsers(UserRole role, AccountStatus status) {
        return users.listUsers(role, status).stream().map(UserResponse::from).toList();
    }

    @Transactional
    public UserResponse createReceptionist(CreateReceptionist request) {
        return UserResponse.from(createAccount(request.email(), request.fullName(), request.phone(),
                request.password(), UserRole.RECEPTIONIST));
    }

    /**
     * Bootstraps the first ADMIN account from environment configuration when no ADMIN exists yet.
     */
    @Transactional
    public boolean bootstrapInitialAdmin(String rawEmail, String rawPassword) {
        String email = AccountRequests.normalizeEmail(rawEmail);
        if (email == null || email.isEmpty() || rawPassword == null || rawPassword.isBlank()) {
            return false;
        }
        if (users.countByRole(UserRole.ADMIN) > 0) {
            return false;
        }
        if (email.length() > 255 || !email.contains("@")) {
            throw new IllegalStateException("app.security.bootstrap-admin-email must be a valid email address");
        }
        if (!validPassword(rawPassword)) {
            throw new IllegalStateException("app.security.bootstrap-admin-password must be 8 characters to 72 UTF-8 bytes");
        }
        createAccount(email, "System Administrator", "0900000000", rawPassword, UserRole.ADMIN);
        return true;
    }

    @Transactional
    public UserResponse updateStatus(long callerId, long userId, AccountStatus status) {
        // Lock active administrators first so status updates cannot race against the last-admin check.
        var activeAdmins = users.findByRoleAndStatusOrderById(UserRole.ADMIN, AccountStatus.ACTIVE);
        if (activeAdmins.stream().noneMatch(admin -> admin.getId() == callerId)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "AUTH_REQUIRED", "Authentication required");
        }

        UserAccount target = users.findForUpdate(userId)
                .orElseThrow(() -> new ResourceNotFoundException("RESOURCE_NOT_FOUND", "User account not found"));
        if (status == AccountStatus.LOCKED) {
            if (target.getRole() == UserRole.ADMIN && target.getStatus() == AccountStatus.ACTIVE
                    && activeAdmins.size() == 1) {
                throw new ConflictException("LAST_ACTIVE_ADMIN", "The last active administrator cannot be locked");
            }
            if (callerId == userId) {
                throw new ConflictException("CANNOT_LOCK_SELF", "You cannot lock your own account");
            }
        }
        target.changeStatus(status, now());
        return UserResponse.from(target);
    }

    private UserAccount createAccount(String email, String fullName, String phone, String password, UserRole role) {
        String normalizedPhone = normalizePhone(phone);
        if (!validPassword(password)) {
            throw invalidField("password", "Password must be at least 8 characters and at most 72 UTF-8 bytes");
        }
        UserAccount user = new UserAccount(email, passwordEncoder.encode(password), fullName, normalizedPhone, role, now());
        try {
            return users.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            if (ex.getMostSpecificCause() instanceof SQLException sql
                    && ("23505".equals(sql.getSQLState()) || sql.getErrorCode() == 1062)) {
                throw new ConflictException("EMAIL_ALREADY_EXISTS", "Email is already registered");
            }
            throw ex;
        }
    }

    private AuthResponse session(UserAccount user) {
        return new AuthResponse(jwt.issue(user.getId()), "Bearer", jwt.lifetimeSeconds(), UserResponse.from(user));
    }

    private LocalDateTime now() {
        return LocalDateTime.ofInstant(clock.instant(), UserResponse.VIETNAM_OFFSET);
    }

    private static UserAccount requireActive(UserAccount user) {
        if (user == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "AUTH_REQUIRED", "Authentication required");
        }
        if (user.getStatus() != AccountStatus.ACTIVE) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_LOCKED", "Account is locked");
        }
        return user;
    }

    private static String normalizePhone(String phone) {
        return VietnamesePhoneNumber.normalize(phone, "phone");
    }

    private static boolean validPassword(String password) {
        return password != null && password.length() <= 72 && password.codePointCount(0, password.length()) >= 8
                && StandardCharsets.UTF_8.newEncoder().canEncode(password)
                && password.getBytes(StandardCharsets.UTF_8).length <= 72;
    }

    private static ValidationException invalidField(String field, String message) {
        return new ValidationException("Validation failed", Map.of(field, message));
    }
}
