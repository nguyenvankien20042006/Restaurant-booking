package com.example.backend.booking.dto;

import com.example.backend.booking.dto.ReservationCreateRequest.Item;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

public record ReservationItemsUpdateRequest(
        @NotNull @Size(max = 1500) List<@NotNull @Valid Item> items,
        @NotNull @DecimalMin("0") @Digits(integer = 20, fraction = 4) BigDecimal expectedTotal
) {}
