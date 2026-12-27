package com.example.backend.chat.service;

import com.example.backend.common.config.RestaurantProperties;
import com.sun.net.httpserver.HttpServer;
import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ConcurrentLinkedQueue;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;

public final class GeminiStub implements AutoCloseable {
    private final HttpServer server;
    private final ConcurrentLinkedQueue<String> responses = new ConcurrentLinkedQueue<>();
    public volatile JSONObject last;

    public GeminiStub(LlmAssistantClient port) throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            try (exchange) {
                last = new JSONObject(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                var response = responses.poll();
                var bytes = (response == null ? "{}" : response).getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(response == null ? 429 : 200, bytes.length);
                exchange.getResponseBody().write(bytes);
            } catch (org.json.JSONException e) {
                throw new IOException(e);
            }
        });
        server.start();
        String url = "http://127.0.0.1:" + server.getAddress().getPort();
        var config = new RestaurantProperties.LlmProperties("gemini", "local-fixture", "gemini-3.5-flash-lite", url, 3000, 10);
        var client = new GeminiLlmAssistantClient(config, url);
        doAnswer(i -> client.generateReply(i.getArgument(0), i.getArgument(1), i.getArgument(2), i.getArgument(3)))
                .when(port).generateReply(any(), any(), any(), any());
    }

    private void enqueue(JSONArray parts) throws Exception {
        var content = new JSONObject().put("role", "model").put("parts", parts);
        responses.add(new JSONObject().put("candidates", new JSONArray().put(new JSONObject().put("content", content))).toString());
    }

    public void call(String name, JSONObject args) throws Exception {
        calls(name, args, 1);
    }

    public void calls(String name, JSONObject args, int count) throws Exception {
        var parts = new JSONArray();
        for (int i = 0; i < count; i++) {
            parts.put(new JSONObject().put("thoughtSignature", "opaque").put("functionCall",
                    new JSONObject().put("name", name).put("id", "call-" + i).put("args", args)));
        }
        enqueue(parts);
    }

    public void answer(String reply, long... ids) throws Exception {
        var selected = new JSONArray();
        for (long id : ids) selected.put(id);
        enqueue(new JSONArray().put(new JSONObject().put("text", new JSONObject().put("reply", reply)
                .put("selectedMenuItemIds", selected).toString())));
    }

    public JSONObject result() throws Exception {
        var contents = last.getJSONArray("contents");
        return contents.getJSONObject(contents.length() - 1).getJSONArray("parts").getJSONObject(0)
                .getJSONObject("functionResponse").getJSONObject("response");
    }

    @Override public void close() { server.stop(0); }
}
