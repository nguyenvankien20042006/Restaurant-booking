package com.example.backend.iam.dto;

import com.example.backend.iam.domain.AccountStatus;
import com.example.backend.iam.domain.UserRole;
import com.example.backend.iam.entity.UserAccount;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;

public record UserResponse(long id, String email, String fullName, String phone, String preferredLanguage,
                           UserRole role, AccountStatus status, OffsetDateTime createdAt, OffsetDateTime updatedAt) {
    public static final ZoneOffset VIETNAM_OFFSET = ZoneOffset.ofHours(7);

    public static UserResponse from(UserAccount user) {
        return new UserResponse(user.getId(), user.getEmail(), user.getFullName(), user.getPhone(),
                user.getPreferredLanguage(), user.getRole(), user.getStatus(),
                user.getCreatedAt().atOffset(VIETNAM_OFFSET), user.getUpdatedAt().atOffset(VIETNAM_OFFSET));
    }
}
