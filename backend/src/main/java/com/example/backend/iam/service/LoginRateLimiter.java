package com.example.backend.iam.service;

import com.example.backend.common.exception.RateLimitException;
import com.example.backend.iam.entity.UserAccount;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Queue;
import java.util.function.Supplier;

@Component
@Profile("!health")
public class LoginRateLimiter {

    static final int MAX_TRACKED_CLIENTS = 4_096;
    private static final int MAX_FAILURES = 5;
    private static final int WINDOW_SECONDS = 300;
    private final HashMap<Key, History> failures = new HashMap<>();
    private final Clock clock;

    public LoginRateLimiter(Clock clock) {
        this.clock = clock;
    }

    UserAccount authenticate(String ip, String email, Supplier<UserAccount> verifyCredentials) {
        Key key = new Key(ip, email);
        History history = acquire(key);
        try {
            // Serialize verification only for the same IP and email.
            synchronized (history) {
                Instant now = clock.instant();
                Queue<Instant> recent = history.attempts;
                expire(recent, now);
                if (recent.size() >= MAX_FAILURES) {
                    Instant expiresAt = recent.element().plusSeconds(WINDOW_SECONDS);
                    long retry = expiresAt.getEpochSecond() - now.getEpochSecond();
                    throw limited(retry + (expiresAt.getNano() > now.getNano() ? 1 : 0));
                }
                UserAccount user = verifyCredentials.get();
                if (user == null) recent.add(clock.instant());
                else recent.clear();
                return user;
            }
        } finally {
            release(key, history);
        }
    }

    private synchronized History acquire(Key key) {
        if (failures.size() >= MAX_TRACKED_CLIENTS && !failures.containsKey(key)) {
            removeExpiredFailures();
            if (failures.size() >= MAX_TRACKED_CLIENTS) throw limited(WINDOW_SECONDS);
        }
        History history = failures.computeIfAbsent(key, ignored -> new History());
        history.inUse++;
        return history;
    }

    private synchronized void release(Key key, History history) {
        history.inUse--;
        if (history.inUse == 0 && history.attempts.isEmpty()) failures.remove(key);
    }

    private static RateLimitException limited(long seconds) {
        return new RateLimitException("RATE_LIMITED", "Too many failed sign-in attempts", seconds);
    }

    @Scheduled(fixedDelay = 60_000)
    synchronized void removeExpiredFailures() {
        Instant now = clock.instant();
        failures.values().removeIf(history -> {
            if (history.inUse > 0) return false;
            expire(history.attempts, now);
            return history.attempts.isEmpty();
        });
    }

    private static void expire(Queue<Instant> attempts, Instant now) {
        Instant cutoff = now.minusSeconds(WINDOW_SECONDS);
        while (!attempts.isEmpty() && !attempts.element().isAfter(cutoff)) {
            attempts.remove();
        }
    }

    private record Key(String ip, String email) {}

    private static final class History {
        private final Queue<Instant> attempts = new ArrayDeque<>();
        private int inUse;
    }
}
