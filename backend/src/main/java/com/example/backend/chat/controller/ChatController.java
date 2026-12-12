package com.example.backend.chat.controller;

import com.example.backend.chat.dto.ChatMessageRequest;
import com.example.backend.chat.dto.ChatMessageResponse;
import com.example.backend.chat.service.ChatService;
import com.example.backend.chat.service.ChatSessions;
import com.example.backend.common.exception.RateLimitException;
import com.example.backend.common.exception.ResourceNotFoundException;
import com.example.backend.common.exception.ValidationException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@RestController
@Profile("!health")
@RequestMapping("/api/v1/chat")
public class ChatController {

    private static final String CHAT_COOKIE = "restaurant_chat_owner";
    private final ChatService chat;
    private final ChatSessions sessions;

    public ChatController(ChatService chat, ChatSessions sessions) {
        this.chat = chat;
        this.sessions = sessions;
    }

    @PostMapping("/messages")
    ResponseEntity<ChatMessageResponse> post(@RequestBody ChatMessageRequest input,
                                             @CookieValue(name = CHAT_COOKIE, required = false) UUID owner,
                                             HttpServletRequest request) {
        var message = input.message();
        if (message == null || message.isBlank() || message.codePointCount(0, message.length()) > 500) {
            throw new ValidationException("Invalid chat input");
        }
        var now = Instant.now();
        long wait = sessions.retryAfterSeconds(request.getRemoteAddr(), now);
        if (wait > 0) {
            throw new RateLimitException("RATE_LIMITED", "Chat message limit reached", wait);
        }

        var visitor = owner == null ? UUID.randomUUID() : owner;
        var result = chat.reply(message, input.sessionId(), visitor, now);
        var cookie = ResponseCookie.from(CHAT_COOKIE, visitor.toString())
                .httpOnly(true).secure(request.isSecure()).sameSite("Strict").path("/api/v1/chat")
                .maxAge(Duration.ofMinutes(30)).build();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.SET_COOKIE, cookie.toString()).body(result);
    }

    @DeleteMapping("/sessions/{sessionId}")
    ResponseEntity<Void> delete(@PathVariable UUID sessionId,
                                @CookieValue(name = CHAT_COOKIE, required = false) UUID owner) {
        if (!sessions.delete(sessionId, owner, Instant.now())) {
            throw new ResourceNotFoundException("CHAT_SESSION_NOT_FOUND", "Chat session unavailable");
        }
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
}
