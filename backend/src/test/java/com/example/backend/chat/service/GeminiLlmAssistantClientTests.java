package com.example.backend.chat.service;

import com.example.backend.common.config.RestaurantProperties;
import com.sun.net.httpserver.HttpServer;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;

class GeminiLlmAssistantClientTests {

    @Test
    void refusesUntrustedEndpointsAndRedactsCredentials() {
        var config = new RestaurantProperties.LlmProperties("gemini", "private-key", "gemini-2.5-flash",
                "https://generativelanguage.googleapis.com.example.org/v1beta/models", 1000, 10);
        var props = new RestaurantProperties(null, null, config);
        assertFalse(props.toString().contains("private-key"));
        assertTrue(new GeminiLlmAssistantClient(props).generateReply("hello", List.of(), "en").isEmpty());
    }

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
        var client = new GeminiLlmAssistantClient(properties,
                properties.apiUrl() + "/" + properties.model() + ":generateContent");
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

    @Test
    void disablesThinkingBudgetForGemini25FlashToKeepClassificationFast() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var body = new AtomicReference<String>();
        server.createContext("/gemini-2.5-flash:generateContent", exchange -> {
            try (exchange) {
                body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                var json = "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"{\\\"intent\\\":\\\"HELP\\\",\\\"slot\\\":\\\"NONE\\\",\\\"knowledgeTopics\\\":[]}\"}]}}]}";
                var bytes = json.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, bytes.length);
                exchange.getResponseBody().write(bytes);
            }
        });
        server.start();
        try {
            var properties = new RestaurantProperties.LlmProperties("gemini", "private-key", "gemini-2.5-flash",
                    "http://127.0.0.1:" + server.getAddress().getPort(), 1500, 10);
            var client = new GeminiLlmAssistantClient(properties,
                properties.apiUrl() + "/" + properties.model() + ":generateContent");
            assertTrue(client.generateReply("hello", List.of(), "en").flatMap(ModelHint::parse).isPresent());
            var genConfig = new JSONObject(body.get()).getJSONObject("generationConfig");
            assertEquals(0, genConfig.getJSONObject("thinkingConfig").getInt("thinkingBudget"));
        } finally {
            server.stop(0);
        }
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "GEMINI_LIVE_TEST", matches = "true")
    void liveGeminiSmokeAndLatencyCheck() {
        String apiKey = System.getenv("GEMINI_API_KEY");
        assertNotNull(apiKey, "GEMINI_API_KEY must be set when GEMINI_LIVE_TEST=true");
        assertFalse(apiKey.isBlank(), "GEMINI_API_KEY must not be blank");
        String model = System.getenv().getOrDefault("GEMINI_MODEL", "gemini-2.5-flash");
        String apiUrl = System.getenv().getOrDefault("GEMINI_API_URL", "https://generativelanguage.googleapis.com/v1beta/models");
        var properties = new RestaurantProperties.LlmProperties("gemini", apiKey, model, apiUrl, 5000, 10);
        var client = new GeminiLlmAssistantClient(new RestaurantProperties(null, null, properties));
        var prompts = List.of(
                List.of("Nhà hàng mở mấy giờ?", "vi", "FAQ"),
                List.of("Gợi ý món chay ít cay", "vi", "MENU"),
                List.of("Tôi muốn tìm bàn 4 người tối nay", "vi", "BOOKING"),
                List.of("Xem đơn đặt bàn của tôi", "vi", "LOOKUP"),
                List.of("Hôm nay thời tiết Hà Nội sao?", "vi", "OUT_OF_SCOPE"),
                List.of("Where are you located?", "en", "FAQ"),
                List.of("Recommend vegetarian dishes", "en", "MENU"),
                List.of("Table for 2 tomorrow evening", "en", "BOOKING"),
                List.of("Check my upcoming reservations", "en", "LOOKUP"),
                List.of("Write me a Python script", "en", "OUT_OF_SCOPE"));
        var latencies = new java.util.ArrayList<Long>();
        int passed = 0;
        for (var prompt : prompts) {
            long started = System.nanoTime();
            var parsed = client.generateReply(prompt.get(0), List.of(), prompt.get(1)).flatMap(ModelHint::parse);
            latencies.add(Duration.ofNanos(System.nanoTime() - started).toMillis());
            if (parsed.isPresent() && parsed.get().intent().name().equals(prompt.get(2))) passed++;
        }
        latencies.sort(Long::compareTo);
        long p50 = latencies.get(latencies.size() / 2);
        long p95 = latencies.get((int) Math.ceil(latencies.size() * 0.95) - 1);
        System.out.printf("GEMINI_LIVE model=%s passed=%d/%d p50=%dms p95=%dms%n", model, passed, prompts.size(), p50, p95);
        assertTrue(passed >= 8, "Expected >= 8/10 valid classifications, got " + passed);
        assertTrue(p95 <= 5000, "Expected p95 <= 5000ms, got " + p95 + "ms");
    }
}
