package com.example.backend.chat.dto;

import java.util.UUID;

public record ChatMessageRequest(String message, UUID sessionId) {}
