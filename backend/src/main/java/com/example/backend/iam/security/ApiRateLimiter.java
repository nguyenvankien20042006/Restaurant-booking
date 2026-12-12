package com.example.backend.iam.security;

import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.concurrent.ConcurrentHashMap;

@Component
@Profile("!health")
class ApiRateLimiter {

    private static final int MAX_REQUESTS = 120;
    private static final long WINDOW_MILLIS = 60_000;
    private final ConcurrentHashMap<String, Window> requests = new ConcurrentHashMap<>();
    private final Clock clock;

    ApiRateLimiter(Clock clock) {
        this.clock = clock;
    }

    long retryAfterSeconds(String ip) {
        long now = clock.millis();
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
    void removeExpiredWindows() {
        long now = clock.millis();
        requests.entrySet().removeIf(entry -> entry.getValue().expiresAt() <= now);
    }

    private record Window(int count, long expiresAt) {}
}
