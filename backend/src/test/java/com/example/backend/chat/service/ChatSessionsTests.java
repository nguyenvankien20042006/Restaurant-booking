package com.example.backend.chat.service;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import java.util.function.UnaryOperator;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

class ChatSessionsTests {

    private final ChatSessions sessions = new ChatSessions();
    private final Instant now = Instant.parse("2026-12-11T00:00:00Z");

    @Test
    void expiresAnIdleSessionAfterThirtyMinutes() {
        var owner = UUID.randomUUID();
        var session = sessions.update(null, owner, now, UnaryOperator.identity());
        assertNotNull(sessions.update(session.id(), owner, now.plus(Duration.ofMinutes(29)), UnaryOperator.identity()));
        assertNull(sessions.update(session.id(), owner, now.plus(Duration.ofMinutes(59)), UnaryOperator.identity()));
    }

    @Test
    void limitsChatPerIpUsingRollingMinuteAndDayWindows() {
        for (int minute = 0; minute < 10; minute++) {
            Instant tick = now.plus(Duration.ofMinutes(minute));
            for (int message = 0; message < 10; message++) {
                assertEquals(0, sessions.retryAfterSeconds("first", tick));
            }
            if (minute < 9) assertEquals(60, sessions.retryAfterSeconds("first", tick));
        }
        assertEquals(85_800, sessions.retryAfterSeconds("first", now.plus(Duration.ofMinutes(10))));
        assertEquals(0, sessions.retryAfterSeconds("second", now.plus(Duration.ofMinutes(10))));
        assertEquals(0, sessions.retryAfterSeconds("first", now.plus(Duration.ofDays(1))));
    }
}
