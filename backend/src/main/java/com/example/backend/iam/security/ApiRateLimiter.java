package com.example.backend.iam.security;

import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.HashMap;

@Component
@Profile("!health")
class ApiRateLimiter {

    static final int MAX_TRACKED_CLIENTS = 4_096;
    private static final int MAX_REQUESTS = 120;
    private static final long WINDOW_MILLIS = 60_000;
    private final HashMap<String, Window> requests = new HashMap<>();
    private final Clock clock;

    ApiRateLimiter(Clock clock) {
        this.clock = clock;
    }

    synchronized long retryAfterSeconds(String ip) {
        long now = clock.millis();
        if (requests.size() >= MAX_TRACKED_CLIENTS && !requests.containsKey(ip)) {
            removeExpiredWindows();
            if (requests.size() >= MAX_TRACKED_CLIENTS) return WINDOW_MILLIS / 1000;
        }
        Window window = requests.compute(ip, (key, current) -> {
            if (current == null || current.expiresAt() <= now) {
                return new Window(1, now + WINDOW_MILLIS);
            }
            if (current.count() > MAX_REQUESTS) {
                return current;
            }
            return new Window(current.count() + 1, current.expiresAt());
        });
        return window.count() <= MAX_REQUESTS ? 0 : (window.expiresAt() - now + 999) / 1000;
    }

    @Scheduled(fixedDelay = 60_000)
    synchronized void removeExpiredWindows() {
        long now = clock.millis();
        requests.entrySet().removeIf(entry -> entry.getValue().expiresAt() <= now);
    }

    private record Window(int count, long expiresAt) {}
}
