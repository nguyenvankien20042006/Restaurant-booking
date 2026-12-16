package com.example.backend.booking.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public final class ReservationActionRequests {
    private ReservationActionRequests() {}

    public record StaffReason(@NotBlank @Size(min = 5, max = 255) String reason) {
        public StaffReason {
            if (reason != null) reason = reason.strip();
        }
    }

    public record CustomerCancellation(@Size(max = 255) String reason) {
        public CustomerCancellation {
            if (reason != null) {
                reason = reason.strip();
                if (reason.isEmpty()) reason = null;
            }
        }
    }

    public record ChangeTable(
            @NotNull @Positive @Digits(integer = 19, fraction = 0) @DecimalMax("9223372036854775807")
            BigDecimal tableId) {}
}
