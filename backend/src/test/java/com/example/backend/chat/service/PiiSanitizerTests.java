package com.example.backend.chat.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

class PiiSanitizerTests {

    @Test
    void opaqueSecretsStayLocal() {
        String secret = "AQ.Ab8" + "x._-".repeat(7);
        assertEquals("[secret]", PiiSanitizer.sanitize(secret));
        org.junit.jupiter.api.Assertions.assertTrue(PiiSanitizer.requiresLocalProcessing(secret));
    }

    @Test
    void masksPhoneNumbersEmailsAndSecretsBeforeOutboundLlmCalls() {
        String raw = "Liên hệ tôi qua 0912-345-678 hoặc +84 987 654 321, email kien@example.com, token Bearer abc123xyz";
        String sanitized = PiiSanitizer.sanitize(raw);

        assertFalse(sanitized.contains("0912"));
        assertFalse(sanitized.contains("987 654 321"));
        assertFalse(sanitized.contains("kien@example.com"));
        assertFalse(sanitized.contains("abc123xyz"));
        assertEquals("Liên hệ tôi qua [phone] hoặc [phone], email [email], token [secret]", sanitized);
    }
}
