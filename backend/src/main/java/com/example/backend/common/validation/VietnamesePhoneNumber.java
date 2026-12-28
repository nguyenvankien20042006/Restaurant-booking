package com.example.backend.common.validation;

import com.example.backend.common.exception.ValidationException;

import java.util.Map;
import java.util.regex.Pattern;

public final class VietnamesePhoneNumber {

    private static final Pattern MOBILE = Pattern.compile("(?:0|\\+84)([35789][0-9]{8})");

    private VietnamesePhoneNumber() {}

    public static String normalize(String value, String field) {
        var matcher = MOBILE.matcher(value == null ? "" : value.strip().replaceAll("[\\s.()-]", ""));
        if (!matcher.matches()) {
            throw new ValidationException("Validation failed",
                    Map.of(field, "Use a Vietnamese mobile number starting with 0 or +84"));
        }
        return "0" + matcher.group(1);
    }
}
