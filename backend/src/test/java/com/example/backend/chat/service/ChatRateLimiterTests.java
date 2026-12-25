package com.example.backend.chat.service;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ChatRateLimiterTests {

    private final ChatRateLimiter limiter = new ChatRateLimiter();
    private final Instant now = Instant.parse("2026-12-11T00:00:00Z");

    @Test
    void limitsChatPerIpUsingRollingMinuteAndDayWindows() {
        for (int minute = 0; minute < 10; minute++) {
            Instant tick = now.plus(Duration.ofMinutes(minute));
            for (int message = 0; message < 10; message++) {
                assertEquals(0, limiter.retryAfterSeconds("first", tick));
            }
            if (minute < 9) assertEquals(60, limiter.retryAfterSeconds("first", tick));
        }
        assertEquals(85_800, limiter.retryAfterSeconds("first", now.plus(Duration.ofMinutes(10))));
        assertEquals(0, limiter.retryAfterSeconds("second", now.plus(Duration.ofMinutes(10))));
        assertEquals(0, limiter.retryAfterSeconds("first", now.plus(Duration.ofDays(1))));
    }
}
