package com.example.backend.common.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Map;

/**
 * Standard API error payload aligned with SRS v1.2 Section 4.4 (Table 19) and IF-06 (+07:00 offset).
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiErrorResponse(
        int status,
        String code,
        String message,
        Map<String, Object> details,
        String traceId,
        OffsetDateTime timestamp
) {
    private static final ZoneOffset VIETNAM_OFFSET = ZoneOffset.ofHours(7);

    public static ApiErrorResponse of(int status, String code, String message) {
        return new ApiErrorResponse(status, code, message, null, null, OffsetDateTime.now(VIETNAM_OFFSET));
    }

    public static ApiErrorResponse of(int status, String code, String message, Map<String, Object> details, String traceId) {
        return new ApiErrorResponse(status, code, message, details, traceId, OffsetDateTime.now(VIETNAM_OFFSET));
    }
}
