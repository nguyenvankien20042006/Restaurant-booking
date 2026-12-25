package com.example.backend.chat.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record ChatMessageRequest(String message, UUID sessionId, @Positive Long tableId,
                                 @Size(max = 30) List<@NotNull @Valid Selection> items,
                                 @Pattern(regexp = "vi|en|VI|EN") String language,
                                 @Positive Long areaId) {
    public ChatMessageRequest(String message, UUID sessionId, Long tableId, List<Selection> items) {
        this(message, sessionId, tableId, items, null, null);
    }

    // Omitted items preserve the cart. An explicit empty array clears it.

    public record Selection(@Positive long menuItemId, @Positive @Max(50) int quantity) {}
}
