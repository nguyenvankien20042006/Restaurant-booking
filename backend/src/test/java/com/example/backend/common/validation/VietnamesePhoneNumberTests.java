package com.example.backend.common.validation;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.junit.jupiter.api.Assertions.assertEquals;

class VietnamesePhoneNumberTests {

    @ParameterizedTest
    @ValueSource(strings = {"090 123 4567", "090-123-4567", "+84 90 123 4567", "(090) 123.4567"})
    void normalizesFormattedMobile(String phone) {
        assertEquals("0901234567", VietnamesePhoneNumber.normalize(phone, "phone"));
    }
}
