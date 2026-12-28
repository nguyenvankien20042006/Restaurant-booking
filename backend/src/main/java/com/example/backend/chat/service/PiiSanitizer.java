package com.example.backend.chat.service;

import java.text.Normalizer;
import java.util.regex.Pattern;

/**
 * Strips contact details and secrets before sending messages to external LLM providers (SRS NFR-S02.2).
 */
public final class PiiSanitizer {

    private static final Pattern EMAIL = Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}");
    private static final Pattern PHONE = Pattern.compile("(?<!\\d)(?:\\+?84|0|\\+\\d{1,3}|(?=\\d{9,12}\\b))(?:[\\s.()-]*\\d){8,12}(?!\\d)");
    private static final Pattern SECRET_TOKEN = Pattern.compile(
            "(?iu)\\b(?:bearer\\s+\\S+|AQ\\.[0-9A-Za-z._-]+|AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z_-]{16,}"
                    + "|eyJ[\\w-]+\\.[\\w-]+\\.[\\w-]+"
                    + "|(?:password|mật khẩu|api[_ -]?key|secret|token)\\s*[:=]\\s*\\S+)");

    private static final Pattern ORDER = Pattern.compile("(?i)\\bRB(?:\\d{6}-[A-Z0-9]{5}|-\\d{3,})\\b");
    private static final Pattern CONTACT = Pattern.compile(
            "(?iu)\\b(?:password|mật khẩu|api[_ -]?key|secret|token)\\s+(?!bearer\\b|\\[secret\\]|[:=])\\S+");

    // Keep personal data on the restaurant server even when a partial regex replacement is possible.
    private static final Pattern PRIVATE = Pattern.compile(
            "@|\\b(?:mat khau|password|token|secret|bearer|api[ _-]?key|jwt|otp|cccd|passport|ho ten|toi ten|ten toi"
                    + "|my name|my address|dia chi cua toi|ma don|order number|reservation code|rb[- ]?\\d+\\w*)\\b"
                    + "|(?:\\d[\\s.()_+-]*){8,}|\\b[0-9a-f]{8}-[0-9a-f-]{27,}\\b");

    private PiiSanitizer() {}

    public static boolean safeForModel(String text) {
        return text != null && !requiresLocalProcessing(text)
                && !ChatMessageParser.sensitive(ChatMessageParser.normalize(text));
    }

    static boolean requiresLocalProcessing(String message) {
        String normalized = ChatMessageParser.normalize(message);
        return PRIVATE.matcher(normalized).find() || !sanitize(message).equals(message.strip());
    }

    public static String sanitize(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }
        String sanitized = ORDER.matcher(Normalizer.normalize(input, Normalizer.Form.NFKC)
                .replaceAll("\\p{Cf}", "")).replaceAll("[order]");
        sanitized = SECRET_TOKEN.matcher(sanitized).replaceAll("[secret]");
        sanitized = EMAIL.matcher(sanitized).replaceAll("[email]");
        sanitized = PHONE.matcher(sanitized).replaceAll("[phone]");
        sanitized = CONTACT.matcher(sanitized).replaceAll("[secret]");
        return sanitized.trim();
    }
}
