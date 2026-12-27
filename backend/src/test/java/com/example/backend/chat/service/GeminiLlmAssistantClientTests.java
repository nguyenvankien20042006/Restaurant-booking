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
            assertTrue(body.get().contains("functionDeclarations"));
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
    void excessSequentialAndParallelCallsGetPairedErrorsAndOneFinalAnswer() throws Exception {
        for (boolean parallel : List.of(false, true)) {
            var port = org.mockito.Mockito.mock(LlmAssistantClient.class);
            try (var server = new GeminiStub(port)) {
                if (parallel) server.calls("get_menu", new JSONObject(), 5);
                else for (int i = 0; i < 4; i++) server.call("get_menu", new JSONObject());
                server.answer("Mời bạn tham khảo.");
                var executions = new java.util.concurrent.atomic.AtomicInteger();
                var result = port.generateReply("Trời lạnh ăn gì?", List.of(), "vi", (name, args) -> {
                    assertEquals("get_menu", name);
                    executions.incrementAndGet();
                    return java.util.Map.of("items", List.of());
                });
                assertEquals(3, executions.get());
                assertEquals("Mời bạn tham khảo.", new JSONObject(result.orElseThrow()).getString("reply"));
                assertEquals("NONE", server.last.getJSONObject("toolConfig")
                        .getJSONObject("functionCallingConfig").getString("mode"));
                var contents = server.last.getJSONArray("contents");
                assertEquals(parallel ? 3 : 9, contents.length());
                var parts = contents.getJSONObject(contents.length() - 1).getJSONArray("parts");
                assertEquals(parallel ? 5 : 1, parts.length());
                for (int i = parallel ? 3 : 0; i < parts.length(); i++) {
                    var rejected = parts.getJSONObject(i).getJSONObject("functionResponse");
                    assertEquals("call-" + i, rejected.getString("id"));
                    assertEquals("Tool limit reached; answer now using available data.",
                            rejected.getJSONObject("response").getString("error"));
                }
            }
        }
    }

    @Test
    void forcedFinalTurnCannotRunAnotherToolOrRetry() throws Exception {
        var port = org.mockito.Mockito.mock(LlmAssistantClient.class);
        try (var server = new GeminiStub(port)) {
            server.calls("get_menu", new JSONObject(), 4);
            server.call("get_menu", new JSONObject());
            server.answer("This extra request must never run.");
            var executions = new java.util.concurrent.atomic.AtomicInteger();
            var result = port.generateReply("Menu", List.of(), "vi", (name, args) -> {
                executions.incrementAndGet();
                return java.util.Map.of("items", List.of());
            });
            assertTrue(result.isEmpty());
            assertEquals(3, executions.get());
            assertEquals(3, server.last.getJSONArray("contents").length());
            assertEquals("NONE", server.last.getJSONObject("toolConfig")
                    .getJSONObject("functionCallingConfig").getString("mode"));
        }
    }

    @Test
    void slowProviderFallsBackWithoutRunningAnyTool() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            try (exchange) {
                Thread.sleep(500);
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
            }
        });
        server.start();
        try {
            String url = "http://127.0.0.1:" + server.getAddress().getPort();
            var config = new RestaurantProperties.LlmProperties("gemini", "local-fixture", "gemini-3.5-flash-lite", url, 100, 2);
            var client = new GeminiLlmAssistantClient(config, url);
            assertTrue(client.generateReply("hello", List.of(), "en", (name, args) -> fail()).isEmpty());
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
        String model = System.getenv().getOrDefault("GEMINI_MODEL", "gemini-3.5-flash-lite");
        String apiUrl = System.getenv().getOrDefault("GEMINI_API_URL", "https://generativelanguage.googleapis.com/v1beta/models");
        var properties = new RestaurantProperties.LlmProperties("gemini", apiKey, model, apiUrl, 5000, 10);
        var client = new GeminiLlmAssistantClient(new RestaurantProperties(null, null, properties));
        var prompts = List.of("Bạn tư vấn các món bán chạy nhất", "Trời lạnh ăn gì?", "Đi với trẻ nhỏ nên ăn món gì?",
                "Mấy giờ mở cửa và tìm bàn cho 4 người ngày mai lúc 19h", "Có bò cháy tỏi không?");
        var latencies = new java.util.ArrayList<Long>();
        int passed = 0;
        for (var prompt : prompts) {
            var calls = new java.util.ArrayList<String>();
            var queries = new java.util.concurrent.atomic.AtomicInteger();
            long started = System.nanoTime();
            var result = client.generateReply("Today " + java.time.LocalDate.now() + ". " + prompt, List.of(), "vi", (name, args) -> {
                calls.add(name);
                if ("get_menu".equals(name) && args.has("query")) queries.incrementAndGet();
                return switch (name) {
                    case "get_menu" -> java.util.Map.of("items", List.of(), "hasSalesData", false);
                    case "search_tables" -> java.util.Map.of("tables", List.of(), "alternatives", List.of());
                    default -> java.util.Map.of("unavailable", true);
                };
            });
            long elapsed = Duration.ofNanos(System.nanoTime() - started).toMillis();
            latencies.add(elapsed);
            boolean valid = result.isPresent() && (prompt.contains("mở cửa")
                    ? calls.containsAll(List.of("get_restaurant_info", "search_tables")) : calls.contains("get_menu"));
            if (valid) passed++;
            System.out.printf("GEMINI_LIVE case=%d valid=%b latency=%dms menu=%d queries=%d%n",
                    latencies.size(), valid, elapsed, java.util.Collections.frequency(calls, "get_menu"), queries.get());
        }
        latencies.sort(Long::compareTo);
        long p50 = latencies.get(latencies.size() / 2);
        long p95 = latencies.get((int) Math.ceil(latencies.size() * 0.95) - 1);
        System.out.printf("GEMINI_LIVE passed=%d/%d p50=%dms p95=%dms%n", passed, prompts.size(), p50, p95);
        assertEquals(prompts.size(), passed);
    }
}
