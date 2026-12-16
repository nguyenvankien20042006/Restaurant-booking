package com.example.backend.booking.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

public record ReservationCreateRequest(
        @NotNull @Positive @Digits(integer = 19, fraction = 0) @DecimalMax("9223372036854775807")
        @Schema(type = "integer", format = "int64") BigDecimal tableId,
        @NotBlank @Pattern(regexp = "[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\\+07:00")
        @Schema(format = "date-time", example = "2026-12-25T19:00:00+07:00") String startTime,
        @NotNull @Min(1) @Max(20) @Digits(integer = 2, fraction = 0)
        @Schema(type = "integer", format = "int32") BigDecimal partySize,
        @NotBlank @Size(max = 100) String contactName,
        @NotBlank @Size(max = 32) String contactPhone,
        @Size(max = 500) String note,
        @Size(max = 1500) List<@NotNull @Valid Item> items,
        @DecimalMin("0") @Digits(integer = 20, fraction = 4) BigDecimal expectedTotal
) {
    public ReservationCreateRequest {
        if (contactName != null) contactName = contactName.strip();
        if (contactPhone != null) contactPhone = contactPhone.strip();
        if (items == null) items = List.of();
    }

    public record Item(
            @NotNull @Positive @Digits(integer = 19, fraction = 0) @DecimalMax("9223372036854775807")
            @Schema(type = "integer", format = "int64") BigDecimal menuItemId,
            @NotNull @Min(1) @Max(50) @Digits(integer = 2, fraction = 0)
            @Schema(type = "integer", format = "int32") BigDecimal quantity,
            @NotNull @DecimalMin("0") @Digits(integer = 15, fraction = 4) BigDecimal expectedUnitPrice,
            @Size(max = 255) String note
    ) {}
}
