package com.example.backend.booking.entity;

import com.example.backend.iam.domain.UserRole;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Entity
@Immutable
@Table(name = "reservation_logs")
@Getter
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
        return record(order, order.getCustomerId(), UserRole.CUSTOMER, "CREATE", null, null, null,
                order.getCreatedAt());
    }

    public static ReservationLog itemsUpdated(Reservation order, LocalDateTime now) {
        return record(order, order.getCustomerId(), UserRole.CUSTOMER, "UPDATE_ITEMS", order.getStatus(),
                order.getTableId(), null, now);
    }

    public static ReservationLog record(Reservation order, long actorId, UserRole role, String action,
                                        ReservationStatus oldStatus, Long previousTableId, String reason,
                                        LocalDateTime now) {
        return entry(order, actorId, role.name(), action, oldStatus, previousTableId, reason, now);
    }

    public static ReservationLog expiration(Reservation order, ReservationStatus oldStatus, String action,
                                            LocalDateTime now) {
        return entry(order, null, "SYSTEM", action, oldStatus, order.getTableId(), null, now);
    }

    private static ReservationLog entry(Reservation order, Long actorId, String actorRole, String action,
                                        ReservationStatus oldStatus, Long previousTableId, String reason,
                                        LocalDateTime now) {
        ReservationLog entry = new ReservationLog();
        entry.reservationId = order.getId();
        entry.actorId = actorId;
        entry.actorRole = actorRole;
        entry.action = action;
        entry.oldStatus = oldStatus;
        entry.newStatus = order.getStatus();
        entry.previousTableId = previousTableId;
        entry.newTableId = order.getTableId();
        entry.reason = reason;
        entry.createdAt = now;
        return entry;
    }
}
