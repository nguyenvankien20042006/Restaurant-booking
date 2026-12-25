package com.example.backend.chat.service;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.Length;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Entity
@Table(name = "chat_drafts")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ChatDraft {

    @Id
    @Column(length = 36)
    String id;

    @Column(nullable = false)
    long customerId;

    @JdbcTypeCode(SqlTypes.LONG32VARCHAR)
    @Column(length = Length.LONG32)
    String proposal;

    @Column(nullable = false)
    LocalDateTime expiresAt;

    ChatDraft(String id, long customerId, String proposal, LocalDateTime expiresAt) {
        this.id = id;
        this.customerId = customerId;
        this.proposal = proposal;
        this.expiresAt = expiresAt;
    }
}
