package com.example.backend.booking.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Entity
@Immutable
@Table(name = "reservation_logs")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ReservationLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private long reservationId;

    private Long actorId;

    @Column(nullable = false, length = 16)
    private String actorRole;

    @Column(nullable = false, length = 32)
    private String action;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(length = 16)
    private ReservationStatus oldStatus;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 16)
    private ReservationStatus newStatus;

    private Long previousTableId;
    private Long newTableId;

    @Column(length = 255)
    private String reason;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    public static ReservationLog creation(Reservation order) {
        ReservationLog entry = new ReservationLog();
        entry.reservationId = order.getId();
        entry.actorId = order.getCustomerId();
        entry.actorRole = "CUSTOMER";
        entry.action = "CREATE";
        entry.newStatus = order.getStatus();
        entry.newTableId = order.getTableId();
        entry.createdAt = order.getCreatedAt();
        return entry;
    }
}
