package com.example.backend.iam.security;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ApiRateLimiterTests {

    @Test
    void rejectsNewKeysAtCapacityAndReclaimsExpiredEntries() {
        Clock clock = mock(Clock.class);
        ApiRateLimiter limiter = new ApiRateLimiter(clock);
        Map<?, ?> tracked = (Map<?, ?>) ReflectionTestUtils.getField(limiter, "requests");
        assertNotNull(tracked);
        when(clock.millis()).thenReturn(0L);
        for (int i = 0; i < ApiRateLimiter.MAX_TRACKED_CLIENTS; i++) {
            assertEquals(0, limiter.retryAfterSeconds("ip" + i));
        }
        assertTrue(limiter.retryAfterSeconds("new") > 0);
        assertEquals(0, limiter.retryAfterSeconds("ip0"));
        assertEquals(ApiRateLimiter.MAX_TRACKED_CLIENTS, tracked.size());

        when(clock.millis()).thenReturn(60_000L);
        assertEquals(0, limiter.retryAfterSeconds("new"));
        assertEquals(1, tracked.size());
    }
}
