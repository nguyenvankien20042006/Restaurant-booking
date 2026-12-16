package com.example.backend.booking.service;

import com.example.backend.common.config.RestaurantProperties;
import com.example.backend.common.config.RestaurantProperties.BookingProperties;
import com.example.backend.common.exception.BusinessRuleException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class BookingTimePolicyTests {

    private final BookingTimePolicy policy = new BookingTimePolicy(new RestaurantProperties(
            new BookingProperties(LocalTime.of(11, 15), LocalTime.of(22, 0), LocalTime.of(21, 30),
                    45, 90, 90, 7, 15, 30, 3, 10),
            null, null), Clock.fixed(Instant.parse("2026-12-15T17:15:00Z"), ZoneOffset.UTC));

    @Test
    void usesLocalDateAndConfiguredOpeningTimeStepAndTurnDuration() {
        LocalDateTime now = policy.now();
        assertEquals(LocalDateTime.parse("2026-12-16T00:15"), now);
        LocalDateTime start = LocalDateTime.parse("2026-12-23T20:15");
        policy.requireAllowed(start, now);
        assertEquals(LocalDateTime.parse("2026-12-23T21:45"), policy.endTime(start));

        assertViolation("BOOKING_TOO_FAR_AHEAD", "2026-12-24T11:15", now);
        assertViolation("INVALID_TIME_STEP", "2026-12-16T11:45", now);
        assertViolation("OUTSIDE_OPENING_HOURS", "2026-12-16T21:00", now);
    }

    @Test
    void enforcesLeadTimeWithoutRoundingOffSeconds() {
        LocalDateTime start = LocalDateTime.parse("2026-12-16T11:15");
        LocalDateTime exactLead = start.minusMinutes(90);
        policy.requireAllowed(start, exactLead);
        assertViolation("BOOKING_LEAD_TIME_VIOLATION", "2026-12-16T11:15", exactLead.plusNanos(1));
    }

    private void assertViolation(String code, String start, LocalDateTime now) {
        var exception = assertThrows(BusinessRuleException.class,
                () -> policy.requireAllowed(LocalDateTime.parse(start), now));
        assertEquals(code, exception.getCode());
    }
}
