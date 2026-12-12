package com.example.backend.chat.service;

import java.util.List;
import java.util.Optional;

/**
 * Port for external LLM providers (SRS IF-07, NFR-S02.2, NFR-S04, CX-10).
 * Implementations must sanitize PII (phone numbers, emails, secrets) before outbound calls
 * and never execute real booking mutations directly without server-verified user confirmation.
 */
public interface LlmAssistantClient {

    record TurnMessage(String role, String content) {}

    Optional<String> generateReply(String sanitizedUserMessage, List<TurnMessage> recentTurns, String language);
}
