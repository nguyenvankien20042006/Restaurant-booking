package com.example.backend.booking.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.Length;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Entity
@Table(name = "idempotency_keys", uniqueConstraints = @UniqueConstraint(
        name = "uk_idempotency_scope", columnNames = {"caller_id", "endpoint", "request_key"}))
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Getter
public class IdempotencyRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private long callerId;

    @Column(nullable = false, length = 100)
    private String endpoint;

    @Column(nullable = false, length = 36)
    private String requestKey;

    @Column(nullable = false, length = 64)
    private String payloadHash;

    @JdbcTypeCode(SqlTypes.LONG32VARCHAR)
    @Column(nullable = false, length = Length.LONG32)
    private String responseBody;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    public IdempotencyRecord(long callerId, String endpoint, String requestKey, String payloadHash,
                             String responseBody, LocalDateTime createdAt) {
        this.callerId = callerId;
        this.endpoint = endpoint;
        this.requestKey = requestKey;
        this.payloadHash = payloadHash;
        this.responseBody = responseBody;
        this.createdAt = createdAt;
    }
}
