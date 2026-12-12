package com.example.backend.iam.security;

import com.example.backend.common.exception.ApiException;
import com.example.backend.iam.domain.AccountStatus;
import com.example.backend.iam.entity.UserAccount;
import com.example.backend.iam.repository.UserAccountRepository;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

final class JwtAuthenticationFilter extends OncePerRequestFilter {

    static final String AUTH_FAILURE_ATTRIBUTE = JwtAuthenticationFilter.class.getName() + ".AUTH_FAILURE";
    private static final String BEARER_PREFIX = "Bearer ";
    private final JwtService jwt;
    private final UserAccountRepository users;

    JwtAuthenticationFilter(JwtService jwt, UserAccountRepository users) {
        this.jwt = jwt;
        this.users = users;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.regionMatches(true, 0, BEARER_PREFIX, 0, BEARER_PREFIX.length())) {
            authenticate(request, header.substring(BEARER_PREFIX.length()).strip());
        }
        chain.doFilter(request, response);
    }

    private void authenticate(HttpServletRequest request, String token) {
        if (token.isEmpty()) {
            request.setAttribute(AUTH_FAILURE_ATTRIBUTE,
                    new ApiException(HttpStatus.UNAUTHORIZED, "AUTH_TOKEN_INVALID", "Access token is invalid"));
            return;
        }
        long userId;
        try {
            userId = jwt.subject(token);
        } catch (ExpiredJwtException | JwtService.TokenExpiredException ex) {
            request.setAttribute(AUTH_FAILURE_ATTRIBUTE,
                    new ApiException(HttpStatus.UNAUTHORIZED, "AUTH_TOKEN_EXPIRED", "Access token has expired"));
            return;
        } catch (JwtException | IllegalArgumentException ex) {
            request.setAttribute(AUTH_FAILURE_ATTRIBUTE,
                    new ApiException(HttpStatus.UNAUTHORIZED, "AUTH_TOKEN_INVALID", "Access token is invalid"));
            return;
        }
        UserAccount user = users.findById(userId).orElse(null);
        if (user == null) {
            request.setAttribute(AUTH_FAILURE_ATTRIBUTE,
                    new ApiException(HttpStatus.UNAUTHORIZED, "AUTH_TOKEN_INVALID", "Access token is invalid"));
            return;
        }
        if (user.getStatus() != AccountStatus.ACTIVE) {
            request.setAttribute(AUTH_FAILURE_ATTRIBUTE,
                    new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_LOCKED", "Account is locked"));
            return;
        }
        var authorities = AuthorityUtils.createAuthorityList("ROLE_" + user.getRole().name());
        var authentication = UsernamePasswordAuthenticationToken.authenticated(userId, null, authorities);
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
    }
}
