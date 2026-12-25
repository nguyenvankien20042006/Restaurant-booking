package com.example.backend.chat.service;

import com.example.backend.chat.dto.ChatMessageRequest;
import com.example.backend.common.config.RestaurantProperties;
import com.sun.net.httpserver.HttpServer;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class GeminiLlmAssistantClientTests {

    @Test
    void filtersOutboundTurnsRejectsUntrustedCommandsAndFallsBackOnDisconnect() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var body = new AtomicReference<String>();
        var answer = new AtomicReference<>("{}");
        server.createContext("/model:generateContent", exchange -> {
            try (exchange) {
                body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                var bytes = answer.get().getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, bytes.length);
                exchange.getResponseBody().write(bytes);
            }
        });
        server.start();
        var properties = new RestaurantProperties.LlmProperties("gemini", "private-key", "model",
                "http://127.0.0.1:" + server.getAddress().getPort(), 1500, 99);
        var client = new GeminiLlmAssistantClient(new RestaurantProperties(null, null, properties));
        var sessions = mock(ChatSessions.class);
        var drafts = mock(ChatDraftService.class);
        var chat = new ChatService(null, sessions, client, null, null, null, drafts);
        var history = IntStream.range(0, 15).mapToObj(i -> new LlmAssistantClient.TurnMessage(
                "user", "turn-" + i + " legacy@example.org +84 912 345 678")).toList();
        String message = "<script>alert(1)</script> 0901234567 password=confidential Bearer abc123 api_key=hidden";
        var input = new ChatMessageRequest(message, null, null, List.of());
        when(sessions.update(null, "user:1", message)).thenReturn(new ChatSessions.Session(
                UUID.randomUUID(), ChatContext.empty(), history, LocalDate.of(2026, 12, 25)));
        try {
            assertTrue(chat.reply(input, "user:1", 1L).fallback());
            var contents = new JSONObject(body.get()).getJSONArray("contents");
            assertEquals(10, contents.length());
            assertTrue(contents.getJSONObject(0).toString().contains("turn-6 "));
            for (String secret : List.of("0901234567", "confidential", "abc123", "hidden",
                    "legacy@example.org", "912 345", "private-key")) {
                assertFalse(body.get().contains(secret));
            }
            for (String command : List.of("MENU_ITEM_999999", "CREATE_RESERVATION", "LOOKUP user:2", "<script>")) {
                answer.set("""
                        {"candidates":[{"content":{"parts":[{"text":"%s"}]}}]}
                        """.formatted(command));
                var result = chat.reply(input, "user:1", 1L);
                assertTrue(result.fallback());
                assertFalse(result.reply().contains(command));
                assertTrue(result.cards().isEmpty());
                assertNull(result.draft());
                assertTrue(result.reservations().isEmpty());
            }
            answer.set("""
                    {"candidates":[{"content":{"parts":[{"text":"HELP"}]}}]}
                    """);
            assertFalse(chat.reply(input, "user:1", 1L).fallback());
        } finally {
            server.stop(0);
        }
        assertTimeout(Duration.ofSeconds(8), () -> {
            var result = chat.reply(input, "user:1", 1L);
            assertTrue(result.fallback());
            assertEquals("#booking-form", result.bookingForm().url());
        });
        verifyNoInteractions(drafts);
    }
}
