package com.example.backend.booking.service;

import com.example.backend.common.config.RestaurantProperties;
import com.example.backend.common.config.RestaurantProperties.BookingProperties;
import com.example.backend.common.exception.BusinessRuleException;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneId;

@Component
@Profile("!health")
public class BookingTimePolicy {

    static final ZoneId RESTAURANT_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    public static final int CUSTOMER_CHANGE_MINUTES = 120;

    private final BookingProperties properties;
    private final Clock clock;

    public BookingTimePolicy(RestaurantProperties properties, Clock clock) {
        this.properties = properties.booking();
        this.clock = clock;
    }

    public LocalDateTime now() {
        return LocalDateTime.ofInstant(clock.instant(), RESTAURANT_ZONE);
    }

    public LocalDateTime endTime(LocalDateTime start) {
        return start.plusMinutes(properties.turnDurationMinutes());
    }

    public LocalDateTime approvalDeadline(LocalDateTime start) {
        return start.plusMinutes(properties.holdGraceMinutes());
    }

    public LocalDateTime earliestCheckIn(LocalDateTime start) {
        return start.minusMinutes(properties.earlyCheckinMinutes());
    }

    public LocalDateTime latestCheckIn(LocalDateTime start) {
        return start.plusMinutes(properties.holdGraceMinutes());
    }

    public LocalDateTime expirationCutoff(LocalDateTime now) {
        return now.minusMinutes(properties.holdGraceMinutes());
    }

    public boolean canCheckInAt(LocalDateTime start, LocalDateTime at) {
        return at.toLocalDate().equals(start.toLocalDate())
                && !at.isBefore(earliestCheckIn(start)) && at.isBefore(latestCheckIn(start));
    }

    public LocalDateTime customerChangeDeadline(LocalDateTime start) {
        return start.minusMinutes(CUSTOMER_CHANGE_MINUTES);
    }

    public void requireAllowed(LocalDateTime start, LocalDateTime now) {
        Violation violation = violation(start, now);
        if (violation != null) {
            throw new BusinessRuleException(violation.name(), violation.message);
        }
    }

    boolean allows(LocalDateTime start, LocalDateTime now) {
        return violation(start, now) == null;
    }

    private Violation violation(LocalDateTime start, LocalDateTime now) {
        if (start.isBefore(now.plusMinutes(properties.minLeadTimeMinutes()))) {
            return Violation.BOOKING_LEAD_TIME_VIOLATION;
        }
        if (start.toLocalDate().isAfter(now.toLocalDate().plusDays(properties.maxAdvanceDays()))) {
            return Violation.BOOKING_TOO_FAR_AHEAD;
        }

        var date = start.toLocalDate();
        var opensAt = date.atTime(properties.openingTime());
        if (start.isBefore(opensAt) || start.isAfter(date.atTime(properties.lastBookingTime()))
                || endTime(start).isAfter(date.atTime(properties.closingTime()))) {
            return Violation.OUTSIDE_OPENING_HOURS;
        }

        long stepSeconds = properties.slotStepMinutes() * 60L;
        if (start.getNano() != 0 || Duration.between(opensAt, start).getSeconds() % stepSeconds != 0) {
            return Violation.INVALID_TIME_STEP;
        }
        return null;
    }

    private enum Violation {
        BOOKING_LEAD_TIME_VIOLATION("The booking starts too soon"),
        BOOKING_TOO_FAR_AHEAD("The booking date is beyond the advance booking window"),
        OUTSIDE_OPENING_HOURS("The booking slot is outside restaurant opening hours"),
        INVALID_TIME_STEP("The start time is not aligned with a booking slot");

        private final String message;

        Violation(String message) {
            this.message = message;
        }
    }
}
