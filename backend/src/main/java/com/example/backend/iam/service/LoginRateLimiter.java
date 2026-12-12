package com.example.backend.iam.service;

import com.example.backend.common.exception.RateLimitException;
import com.example.backend.iam.entity.UserAccount;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Queue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

@Component
@Profile("!health")
public class LoginRateLimiter {

    private static final int MAX_FAILURES = 5;
    private static final int WINDOW_SECONDS = 300;
    private final ConcurrentHashMap<Key, Queue<Instant>> failures = new ConcurrentHashMap<>();
    private final Clock clock;

    public LoginRateLimiter(Clock clock) {
        this.clock = clock;
    }

    UserAccount authenticate(String ip, String email, Supplier<UserAccount> verifyCredentials) {
        var result = new LoginResult();
        failures.compute(new Key(ip, email), (key, attempts) -> {
            Instant now = clock.instant();
            Queue<Instant> recent = attempts == null ? new ArrayDeque<>() : attempts;
            expire(recent, now);
            if (recent.size() >= MAX_FAILURES) {
                Instant expiresAt = recent.element().plusSeconds(WINDOW_SECONDS);
                result.retryAfterSeconds = expiresAt.getEpochSecond() - now.getEpochSecond();
                if (expiresAt.getNano() > now.getNano()) {
                    result.retryAfterSeconds++;
                }
                return recent;
            }

            result.user = verifyCredentials.get();
            if (result.user != null) {
                return null;
            }

            recent.add(clock.instant());
            return recent;
        });
        if (result.retryAfterSeconds > 0) {
            throw new RateLimitException("RATE_LIMITED", "Too many failed sign-in attempts", result.retryAfterSeconds);
        }
        return result.user;
    }

    @Scheduled(fixedDelay = 60_000)
    void removeExpiredFailures() {
        Instant now = clock.instant();
        failures.forEach((key, ignored) -> failures.computeIfPresent(key, (candidate, attempts) -> {
            expire(attempts, now);
            return attempts.isEmpty() ? null : attempts;
        }));
    }

    private static void expire(Queue<Instant> attempts, Instant now) {
        Instant cutoff = now.minusSeconds(WINDOW_SECONDS);
        while (!attempts.isEmpty() && !attempts.element().isAfter(cutoff)) {
            attempts.remove();
        }
    }

    private record Key(String ip, String email) {}

    private static final class LoginResult {
        private UserAccount user;
        private long retryAfterSeconds;
    }
}
