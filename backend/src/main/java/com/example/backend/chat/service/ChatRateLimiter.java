package com.example.backend.chat.service;

import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Map;

@Component
public class ChatRateLimiter {

    private static final Duration MINUTE = Duration.ofMinutes(1);
    private static final Duration DAY = Duration.ofDays(1);
    private static final int MAX_TRACKED_CLIENTS = 4_096;

    private final Map<String, ArrayDeque<Instant>> traffic = new HashMap<>();

    public synchronized long retryAfterSeconds(String client, Instant now) {
        Instant yesterday = now.minus(DAY);
        traffic.values().removeIf(history -> !history.getLast().isAfter(yesterday));
        var history = traffic.get(client);
        if (history == null) {
            if (traffic.size() >= MAX_TRACKED_CLIENTS) return 60;
            history = new ArrayDeque<>();
            traffic.put(client, history);
        }
        while (!history.isEmpty() && !history.getFirst().isAfter(yesterday)) history.removeFirst();

        var minuteAgo = now.minus(MINUTE);
        var recent = history.stream().filter(event -> event.isAfter(minuteAgo)).toList();
        long minuteWait = recent.size() >= 10 ? secondsUntil(now, recent.get(0).plus(MINUTE)) : 0;
        long dayWait = history.size() >= 100 ? secondsUntil(now, history.getFirst().plus(DAY)) : 0;
        long wait = Math.max(minuteWait, dayWait);
        if (wait == 0) history.addLast(now);
        return wait;
    }

    private static long secondsUntil(Instant now, Instant ends) {
        return Duration.between(now, ends).plusNanos(999_999_999).toSeconds();
    }
}
