package com.example.backend.chat.service;

import com.example.backend.common.config.RestaurantProperties;
import com.sun.net.httpserver.HttpServer;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;

class GeminiLlmAssistantClientTests {

    @Test
    void filtersOutboundTurnsRejectsUntrustedCommandsAndFallsBackOnDisconnect() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var body = new AtomicReference<String>();
        var status = new java.util.concurrent.atomic.AtomicInteger(200);
        var answer = new AtomicReference<>("{}");
        server.createContext("/model:generateContent", exchange -> {
            try (exchange) {
                body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                var bytes = answer.get().getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(status.get(), bytes.length);
                exchange.getResponseBody().write(bytes);
            }
        });
        server.start();
        var properties = new RestaurantProperties.LlmProperties("gemini", "private-key", "model",
                "http://127.0.0.1:" + server.getAddress().getPort(), 1500, 99);
        var client = new GeminiLlmAssistantClient(new RestaurantProperties(null, null, properties));
        var history = IntStream.range(0, 15).mapToObj(i -> new LlmAssistantClient.TurnMessage(
                "user", "turn-" + i + " legacy@example.org +84 912 345 678")).toList();
        String message = "<script>alert(1)</script> 0901234567 password=confidential Bearer abc123 api_key=hidden";
        try {
            assertTrue(client.generateReply(message, history, "en").isEmpty());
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
                assertTrue(client.generateReply(message, history, "en").flatMap(ModelHint::parse).isEmpty());
            }
            String valid = "{\"intent\":\"HELP\",\"slot\":\"NONE\",\"knowledgeTopics\":[]}";
            answer.set("{\"candidates\":[{\"content\":{\"parts\":[{\"text\":" + JSONObject.quote(valid) + "}]}}]}");
            assertTrue(client.generateReply(message, history, "en").flatMap(ModelHint::parse).isPresent());
            assertTrue(body.get().contains("responseJsonSchema"));
            for (int failure : List.of(429, 500, 503)) {
                status.set(failure);
                assertTrue(client.generateReply(message, history, "en").isEmpty());
            }
        } finally {
            server.stop(0);
        }
        assertTimeout(Duration.ofSeconds(8), () -> assertTrue(client.generateReply(message, history, "en").isEmpty()));
    }
}
