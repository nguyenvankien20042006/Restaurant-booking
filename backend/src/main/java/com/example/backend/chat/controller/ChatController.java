package com.example.backend.chat.controller;

import com.example.backend.booking.dto.ReservationResponse;
import com.example.backend.chat.dto.ChatMessageRequest;
import com.example.backend.chat.dto.ChatMessageResponse;
import com.example.backend.chat.service.ChatDraftService;
import com.example.backend.chat.service.ChatRateLimiter;
import com.example.backend.chat.service.ChatService;
import com.example.backend.chat.service.ChatSessions;
import com.example.backend.common.exception.RateLimitException;
import com.example.backend.common.exception.ValidationException;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@Profile("!health")
@RequestMapping("/api/v1/chat")
public class ChatController {

    private static final String CHAT_COOKIE = "restaurant_chat_owner";
    private final ChatService chat;
    private final ChatSessions sessions;
    private final ChatDraftService drafts;
    private final ChatRateLimiter limiter;
    private final Clock clock;

    @GetMapping("/csrf")
    ResponseEntity<CsrfToken> csrf(CsrfToken token) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(token);
    }

    @PostMapping("/messages")
    ResponseEntity<ChatMessageResponse> post(@Valid @RequestBody ChatMessageRequest input,
                                             Authentication authentication,
                                             @CookieValue(name = CHAT_COOKIE, required = false) UUID owner,
                                             HttpServletRequest request) {
        var message = input.message();
        if (message == null || message.isBlank() || message.codePointCount(0, message.length()) > 500) {
            throw new ValidationException("Invalid chat input");
        }
        Long customerId = customerId(authentication);
        String client = authentication == null ? "ip:" + request.getRemoteAddr() : "user:" + authentication.getName();
        long wait = limiter.retryAfterSeconds(client, clock.instant());
        if (wait > 0) {
            throw new RateLimitException("RATE_LIMITED", "Chat message limit reached", wait);
        }

        var visitor = owner == null ? UUID.randomUUID() : owner;
        var result = chat.reply(input, ownerKey(authentication, visitor), customerId,
                customerId != null && owner != null ? "guest:" + owner : null);
        var cookie = ResponseCookie.from(CHAT_COOKIE, visitor.toString())
                .httpOnly(true).secure(request.isSecure()).sameSite("Strict").path("/api/v1/chat")
                .maxAge(Duration.ofMinutes(30)).build();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.SET_COOKIE, cookie.toString()).body(result);
    }

    @PostMapping("/drafts/{draftId}/confirm")
    @SecurityRequirement(name = "bearerAuth")
    ResponseEntity<ReservationResponse> confirm(@AuthenticationPrincipal Long customerId, @PathVariable UUID draftId,
            @RequestHeader(name = "Idempotency-Key", required = false) String key) {
        var result = drafts.confirm(customerId, draftId, key);
        return ResponseEntity.status(result.replayed() ? 200 : 201).cacheControl(CacheControl.noStore())
                .location(URI.create("/api/v1/reservations/" + result.reservation().code())).body(result.reservation());
    }

    private static Long customerId(Authentication auth) {
        return auth != null && auth.getAuthorities().stream().anyMatch(a -> "ROLE_CUSTOMER".equals(a.getAuthority()))
                ? (Long) auth.getPrincipal() : null;
    }

    private static String ownerKey(Authentication auth, UUID visitor) {
        return auth == null ? "guest:" + visitor : "user:" + auth.getName();
    }

    @DeleteMapping("/sessions/{sessionId}")
    ResponseEntity<Void> delete(@PathVariable UUID sessionId, Authentication authentication,
                                @CookieValue(name = CHAT_COOKIE, required = false) UUID owner) {
        sessions.delete(sessionId, ownerKey(authentication, owner));
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
}
