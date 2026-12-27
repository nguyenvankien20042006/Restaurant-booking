package com.example.backend.common.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.LocalTime;

/**
 * Business & integration configuration aligned with SRS v1.2 (CX-01..CX-06, CX-10, FR-01.02).
 */
@ConfigurationProperties(prefix = "app")
public record RestaurantProperties(
        BookingProperties booking,
        SecurityProperties security,
        LlmProperties llm
) {
    public record BookingProperties(
            LocalTime openingTime,
            LocalTime closingTime,
            LocalTime lastBookingTime,
            int slotStepMinutes,
            int turnDurationMinutes,
            int minLeadTimeMinutes,
            int maxAdvanceDays,
            int holdGraceMinutes,
            int earlyCheckinMinutes,
            int maxActiveBookingsPerCustomer,
            int draftExpiryMinutes
    ) {}

    public record SecurityProperties(
            String jwtSecret,
            int jwtExpirationHours,
            String bootstrapAdminEmail,
            String bootstrapAdminPassword
    ) {
        @Override public String toString() { return "SecurityProperties[redacted]"; }
    }

    public record LlmProperties(
            String provider,
            String apiKey,
            String model,
            String apiUrl,
            int timeoutMs,
            int maxTurns
    ) {
        @Override public String toString() { return "LlmProperties[redacted]"; }

        public boolean hasRealApiKey() {
            return apiKey != null && !apiKey.isBlank() && !apiKey.matches("(?i)(mock|fake|dummy|test|placeholder|your[-_]).*");
        }
    }
}
