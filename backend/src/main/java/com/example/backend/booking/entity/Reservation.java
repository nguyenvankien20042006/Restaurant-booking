package com.example.backend.booking.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "reservations", uniqueConstraints = @UniqueConstraint(name = "uk_reservation_code", columnNames = "code"))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Reservation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 14)
    private String code;

    @Column(name = "customer_id", nullable = false)
    private long customerId;

    @Column(nullable = false)
    private long tableId;

    @Column(nullable = false)
    private LocalDateTime startTime;

    @Column(nullable = false)
    private LocalDateTime endTime;

    @Column(nullable = false)
    private int partySize;

    @Column(nullable = false, length = 100)
    private String contactName;

    @Column(nullable = false, length = 10)
    private String contactPhone;

    @Column(length = 500)
    private String note;

    @Column(nullable = false, length = 16)
    private String source;

    @Column(nullable = false, precision = 24, scale = 4)
    private BigDecimal estimatedTotal;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 16)
    private ReservationStatus status;

    @Column(length = 255)
    private String cancellationReason;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(length = 24)
    private CancellationType cancellationType;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    private LocalDateTime updatedAt;

    private LocalDateTime confirmedAt;
    private LocalDateTime checkedInAt;
    private LocalDateTime completedAt;
    private LocalDateTime cancelledAt;

    public Reservation(String code, long customerId, long tableId, LocalDateTime startTime, LocalDateTime endTime,
                       int partySize, String contactName, String contactPhone, String note, BigDecimal estimatedTotal,
                       LocalDateTime now, String source) {
        this.code = code;
        this.customerId = customerId;
        this.tableId = tableId;
        this.startTime = startTime;
        this.endTime = endTime;
        this.partySize = partySize;
        this.contactName = contactName;
        this.contactPhone = contactPhone;
        this.note = note;
        this.source = source;
        this.estimatedTotal = estimatedTotal;
        this.status = ReservationStatus.PENDING;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public void updateEstimatedTotal(BigDecimal estimatedTotal, LocalDateTime now) {
        this.estimatedTotal = estimatedTotal;
        this.updatedAt = now;
    }

    public void confirm(LocalDateTime now) {
        this.status = ReservationStatus.CONFIRMED;
        this.confirmedAt = now;
        this.updatedAt = now;
    }

    public void checkIn(LocalDateTime now) {
        this.status = ReservationStatus.CHECKED_IN;
        this.checkedInAt = now;
        this.updatedAt = now;
    }

    public void complete(LocalDateTime now) {
        this.status = ReservationStatus.COMPLETED;
        this.completedAt = now;
        this.updatedAt = now;
    }

    public void markNoShow(LocalDateTime now) {
        this.status = ReservationStatus.NO_SHOW;
        this.updatedAt = now;
    }

    public void cancel(CancellationType type, String reason, LocalDateTime now) {
        this.status = ReservationStatus.CANCELLED;
        this.cancellationType = type;
        this.cancellationReason = reason;
        this.cancelledAt = now;
        this.updatedAt = now;
    }

    public void changeTable(long tableId, LocalDateTime now) {
        this.tableId = tableId;
        this.updatedAt = now;
    }
}
