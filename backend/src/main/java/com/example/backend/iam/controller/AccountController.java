package com.example.backend.iam.controller;

import com.example.backend.iam.domain.AccountStatus;
import com.example.backend.iam.domain.UserRole;
import com.example.backend.iam.dto.AccountRequests.CreateReceptionist;
import com.example.backend.iam.dto.AccountRequests.Login;
import com.example.backend.iam.dto.AccountRequests.Register;
import com.example.backend.iam.dto.AccountRequests.UpdateProfile;
import com.example.backend.iam.dto.AccountRequests.UpdateStatus;
import com.example.backend.iam.dto.AuthResponse;
import com.example.backend.iam.dto.UserResponse;
import com.example.backend.iam.service.AccountService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@Profile("!health")
@RequestMapping("/api/v1")
public class AccountController {

    private final AccountService accounts;

    public AccountController(AccountService accounts) {
        this.accounts = accounts;
    }

    @PostMapping("/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody Register request) {
        return accounts.register(request);
    }

    @PostMapping("/auth/login")
    public AuthResponse login(@Valid @RequestBody Login request, HttpServletRequest servletRequest) {
        return accounts.login(request, servletRequest.getRemoteAddr());
    }

    @GetMapping("/auth/me")
    @SecurityRequirement(name = "bearerAuth")
    public UserResponse me(@AuthenticationPrincipal Long userId) {
        return accounts.me(userId);
    }

    @PutMapping("/users/me")
    @SecurityRequirement(name = "bearerAuth")
    public UserResponse updateMe(@AuthenticationPrincipal Long userId, @Valid @RequestBody UpdateProfile request) {
        return accounts.updateProfile(userId, request);
    }

    @GetMapping("/admin/users")
    @SecurityRequirement(name = "bearerAuth")
    public List<UserResponse> listUsers(@RequestParam(required = false) UserRole role,
                                        @RequestParam(required = false) AccountStatus status) {
        return accounts.listUsers(role, status);
    }

    @PostMapping("/admin/users")
    @ResponseStatus(HttpStatus.CREATED)
    @SecurityRequirement(name = "bearerAuth")
    public UserResponse createReceptionist(@Valid @RequestBody CreateReceptionist request) {
        return accounts.createReceptionist(request);
    }

    @PatchMapping("/admin/users/{id}/status")
    @SecurityRequirement(name = "bearerAuth")
    public UserResponse updateStatus(@AuthenticationPrincipal Long callerId, @PathVariable long id,
                                     @Valid @RequestBody UpdateStatus request) {
        return accounts.updateStatus(callerId, id, request.status());
    }
}
