package com.example.backend.iam.dto;

import com.example.backend.iam.domain.AccountStatus;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.Locale;

public final class AccountRequests {

    private AccountRequests() {}

    public record Register(
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Size(max = 100) String fullName,
            String phone,
            String password,
            String confirmPassword
    ) {
        public Register {
            email = normalizeEmail(email);
            fullName = strip(fullName);
        }
    }

    public record Login(
            @NotBlank @Size(max = 255) String email,
            @NotNull String password
    ) {
        public Login {
            email = normalizeEmail(email);
        }
    }

    public record CreateReceptionist(
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Size(max = 100) String fullName,
            String phone,
            String password
    ) {
        public CreateReceptionist {
            email = normalizeEmail(email);
            fullName = strip(fullName);
        }
    }

    public record UpdateProfile(
            @NotBlank @Size(max = 100) String fullName,
            String phone,
            @NotNull @Pattern(regexp = "vi|en") String preferredLanguage
    ) {
        public UpdateProfile {
            fullName = strip(fullName);
        }
    }

    public record UpdateStatus(@NotNull AccountStatus status) {}

    public static String normalizeEmail(String email) {
        return email == null ? null : email.strip().toLowerCase(Locale.ROOT);
    }

    private static String strip(String value) {
        return value == null ? null : value.strip();
    }
}
