package com.example.backend.iam.security;

import com.example.backend.common.exception.ApiException;
import com.example.backend.common.exception.RateLimitException;
import com.example.backend.iam.repository.UserAccountRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.util.matcher.AndRequestMatcher;
import org.springframework.security.web.util.matcher.NegatedRequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

import java.io.IOException;
import java.time.Clock;

import static org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher.pathPattern;

@Configuration
public class SecurityConfig {

    @Bean
    @Profile("!health")
    public Clock iamClock() {
        return Clock.systemUTC();
    }

    @Bean
    @Profile("!health")
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    @Profile("!health")
    SecurityFilterChain applicationSecurity(HttpSecurity http, JwtService jwt, UserAccountRepository users,
            ApiRateLimiter apiRateLimiter, @Qualifier("handlerExceptionResolver") HandlerExceptionResolver errors) {
        configureStateless(http);
        // Protect all chat writes, including the first guest request and guest-to-customer handoff.
        // Only explicit draft confirmation is exclusively bound to the JWT principal.
        var chatWrites = new AndRequestMatcher(CsrfFilter.DEFAULT_CSRF_MATCHER, pathPattern("/api/v1/chat/**"),
                new NegatedRequestMatcher(pathPattern(HttpMethod.POST, "/api/v1/chat/drafts/{draftId}/confirm")));
        http.csrf(csrf -> csrf.requireCsrfProtectionMatcher(chatWrites));
        http.authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/api/v1/auth/register", "/api/v1/auth/login").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/menu/**", "/api/v1/areas", "/api/v1/tables",
                                "/api/v1/availability").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/reservations").hasRole("CUSTOMER")
                        .requestMatchers(HttpMethod.POST, "/api/v1/reservations/*/cancel").hasRole("CUSTOMER")
                        .requestMatchers(HttpMethod.PUT, "/api/v1/reservations/*/items").hasRole("CUSTOMER")
                        .requestMatchers(HttpMethod.GET, "/api/v1/reservations/me").hasRole("CUSTOMER")
                        .requestMatchers("/api/v1/chat/drafts/**").hasRole("CUSTOMER")
                        .requestMatchers("/api/v1/chat/**")
                        .access((authn, context) -> {
                            var request = context != null ? context.getRequest() : null;
                            var authentication = authn != null ? authn.get() : null;
                            boolean noAuthHeader = request != null && request.getHeader(HttpHeaders.AUTHORIZATION) == null;
                            boolean authenticated = authentication instanceof UsernamePasswordAuthenticationToken token
                                    && token.isAuthenticated();
                            return new AuthorizationDecision(noAuthHeader || authenticated);
                        })
                        .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                        .requestMatchers("/api/v1/staff/**").hasAnyRole("RECEPTIONIST", "ADMIN")
                        .requestMatchers("/api/v1/**").authenticated()
                        .anyRequest().permitAll())
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint((request, response, ex) -> {
                            ApiException failure = request.getAttribute(JwtAuthenticationFilter.AUTH_FAILURE_ATTRIBUTE)
                                    instanceof ApiException recorded
                                    ? recorded
                                    : new ApiException(HttpStatus.UNAUTHORIZED, "AUTH_REQUIRED", "Authentication required");
                            if (failure.getStatus() == HttpStatus.UNAUTHORIZED) {
                                response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
                            }
                            errors.resolveException(request, response, null, failure);
                        })
                        .accessDeniedHandler((request, response, ex) -> errors.resolveException(request, response, null,
                                ex instanceof CsrfException
                                        ? new ApiException(HttpStatus.FORBIDDEN, "CSRF_INVALID", "Invalid or missing CSRF token")
                                        : new ApiException(HttpStatus.FORBIDDEN, "ACCESS_DENIED", "Access denied"))))
                .addFilterBefore(new JwtAuthenticationFilter(jwt, users), AnonymousAuthenticationFilter.class)
                .addFilterBefore(apiRateLimitFilter(apiRateLimiter, errors), JwtAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    @Profile("health")
    SecurityFilterChain healthSecurity(HttpSecurity http) {
        configureStateless(http);
        return http.authorizeHttpRequests(auth -> auth.anyRequest().permitAll()).build();
    }

    private static void configureStateless(HttpSecurity http) {
        // Keep token storage independent of HttpSession in both profiles.
        var csrfCookies = new CookieCsrfTokenRepository();
        csrfCookies.setCookieCustomizer(cookie -> cookie.path("/api/v1/chat").sameSite("Strict"));
        http.csrf(csrf -> csrf.csrfTokenRepository(csrfCookies))
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .requestCache(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
    }

    private static OncePerRequestFilter apiRateLimitFilter(ApiRateLimiter limiter, HandlerExceptionResolver errors) {
        return new OncePerRequestFilter() {
            @Override
            protected boolean shouldNotFilter(HttpServletRequest request) {
                return !request.getServletPath().startsWith("/api/v1/");
            }

            @Override
            protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
                    throws ServletException, IOException {
                long retry = limiter.retryAfterSeconds(request.getRemoteAddr());
                if (retry > 0) {
                    errors.resolveException(request, response, null,
                            new RateLimitException("RATE_LIMITED", "API request limit reached", retry));
                    return;
                }
                chain.doFilter(request, response);
            }
        };
    }
}
