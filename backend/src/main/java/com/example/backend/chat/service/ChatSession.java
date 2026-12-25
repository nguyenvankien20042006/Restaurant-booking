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
@Table(name = "chat_sessions")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ChatSession {

    @Id
    @Column(length = 36)
    String id;

    @Column(nullable = false, length = 64)
    String ownerKey;

    @JdbcTypeCode(SqlTypes.LONG32VARCHAR)
    @Column(length = Length.LONG32, nullable = false)
    String stateJson;

    @Column(nullable = false)
    LocalDateTime expiresAt;

    ChatSession(String id, String ownerKey, String stateJson, LocalDateTime expiresAt) {
        this.id = id;
        this.ownerKey = ownerKey;
        this.stateJson = stateJson;
        this.expiresAt = expiresAt;
    }
}
