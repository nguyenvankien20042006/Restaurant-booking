package com.example.backend;

import org.json.JSONObject;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Exercise Spring's real cookie/header pair instead of bypassing the security filter. */
public record ChatCsrf(String cookie, String token) {
    public static ChatCsrf fetch(HttpClient client, int port) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/chat/csrf"))
                .timeout(Duration.ofSeconds(5)).GET().build();
        var response = client.send(request, HttpResponse.BodyHandlers.ofString());
        assertEquals(200, response.statusCode());
        assertTrue(response.headers().firstValue("Cache-Control").orElseThrow().contains("no-store"));
        var cookie = response.headers().firstValue("Set-Cookie").orElseThrow();
        assertTrue(cookie.startsWith("XSRF-TOKEN=") && cookie.contains("HttpOnly")
                && cookie.contains("SameSite=Strict") && cookie.contains("Path=/api/v1/chat"));
        var body = new JSONObject(response.body());
        assertEquals("X-XSRF-TOKEN", body.getString("headerName"));
        return new ChatCsrf(cookie.split(";", 2)[0], body.getString("token"));
    }

    public HttpRequest apply(HttpRequest request) {
        String cookies = request.headers().firstValue("Cookie").map(owner -> owner + "; ").orElse("");
        return HttpRequest.newBuilder(request, (name, value) -> !name.equalsIgnoreCase("Cookie"))
                .header("Cookie", cookies + cookie).header("X-XSRF-TOKEN", token).build();
    }
}
