package com.example.backend.chat.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record ChatMessageRequest(String message, UUID sessionId, @Positive Long tableId,
                                 @Size(max = 30) List<@NotNull @Valid Selection> items) {
    public ChatMessageRequest {
        if (items == null) items = List.of();
    }

    public record Selection(@Positive long menuItemId, @Positive @Max(50) int quantity) {}
}
