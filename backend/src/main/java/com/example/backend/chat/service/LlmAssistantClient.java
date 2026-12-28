package com.example.backend.chat.service;

import java.util.List;
import java.util.Optional;

/**
 * Port for external LLM providers (SRS IF-07, NFR-S02.2, NFR-S04, CX-10).
 * Implementations must sanitize PII (phone numbers, emails, secrets) before outbound calls
 * and never execute real booking mutations directly without server-verified user confirmation.
 */
public interface LlmAssistantClient {
    int MAX_TOOL_CALLS = 3;

    record TurnMessage(String role, String content) {}

    interface Tools {
        Object call(String name, tools.jackson.databind.JsonNode arguments);
    }

    default Optional<String> generateReply(String message, List<TurnMessage> history, String language) {
        return generateReply(message, history, language, (name, args) -> java.util.Map.of("error", "Unavailable"));
    }

    Optional<String> generateReply(String message, List<TurnMessage> history, String language, Tools tools);
}
