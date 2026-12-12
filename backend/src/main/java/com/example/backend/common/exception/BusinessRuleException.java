package com.example.backend.common.exception;

import org.springframework.http.HttpStatus;

import java.util.Map;

/**
 * HTTP 422 business rule violation (SRS Section 4.4, Table 19).
 */
public class BusinessRuleException extends ApiException {
    public BusinessRuleException(String code, String message) {
        super(HttpStatus.UNPROCESSABLE_CONTENT, code, message);
    }

    public BusinessRuleException(String code, String message, Map<String, Object> details) {
        super(HttpStatus.UNPROCESSABLE_CONTENT, code, message, details);
    }
}
