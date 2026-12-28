package com.example.backend.iam.service;

import com.example.backend.common.exception.RateLimitException;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class LoginRateLimiterTests {

    @Test
    void rejectsNewKeysAtCapacityAndReclaimsExpiredEntries() {
        Clock clock = mock(Clock.class);
        LoginRateLimiter limiter = new LoginRateLimiter(clock);
        Map<?, ?> tracked = (Map<?, ?>) ReflectionTestUtils.getField(limiter, "failures");
        assertNotNull(tracked);
        when(clock.instant()).thenReturn(Instant.EPOCH);
        for (int i = 0; i < LoginRateLimiter.MAX_TRACKED_CLIENTS; i++) {
            assertNull(limiter.authenticate("ip", "email" + i, () -> null));
        }
        RateLimitException blocked = assertThrows(RateLimitException.class,
                () -> limiter.authenticate("ip", "new", () -> fail("Should not verify credentials")));
        assertEquals(429, blocked.getStatus().value());
        assertTrue(blocked.getRetryAfterSeconds() > 0);
        assertNull(limiter.authenticate("ip", "email0", () -> null));
        assertEquals(LoginRateLimiter.MAX_TRACKED_CLIENTS, tracked.size());

        when(clock.instant()).thenReturn(Instant.EPOCH.plusSeconds(300));
        assertNull(limiter.authenticate("ip", "new", () -> null));
        assertEquals(1, tracked.size());
    }
}
