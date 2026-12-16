package com.example.backend.booking.service;

import com.example.backend.booking.dto.ReservationResponse;
import com.example.backend.booking.entity.CancellationType;
import com.example.backend.booking.entity.Reservation;
import com.example.backend.booking.entity.ReservationLog;
import com.example.backend.booking.entity.ReservationStatus;
import com.example.backend.booking.repository.ReservationLogRepository;
import com.example.backend.booking.repository.ReservationRepository;
import com.example.backend.common.exception.BusinessRuleException;
import com.example.backend.common.exception.ConflictException;
import com.example.backend.common.exception.ResourceNotFoundException;
import com.example.backend.floor.service.FloorService;
import com.example.backend.iam.domain.UserRole;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Map;

@Service
@Profile("!health")
@Transactional(isolation = Isolation.READ_COMMITTED)
public class ReservationLifecycleService {

    private final ReservationRepository orders;
    private final ReservationLogRepository logs;
    private final ReservationReadService read;
    private final ReservationService conflicts;
    private final BookingTimePolicy times;
    private final FloorService floor;

    public ReservationLifecycleService(ReservationRepository orders, ReservationLogRepository logs,
                                       ReservationReadService read, ReservationService conflicts,
                                       BookingTimePolicy times, FloorService floor) {
        this.orders = orders;
        this.logs = logs;
        this.read = read;
        this.conflicts = conflicts;
        this.times = times;
        this.floor = floor;
    }

    public ReservationResponse confirm(long id, Actor actor) {
        Reservation order = lockOrder(id);
        requireStatus(order.getStatus() == ReservationStatus.PENDING);
        long tableId = order.getTableId();
        floor.lockTableForBooking(tableId, order.getPartySize());
        LocalDateTime now = times.now();
        if (!now.isBefore(times.approvalDeadline(order.getStartTime()))) {
            throw new ConflictException("INVALID_STATUS_TRANSITION", "The reservation approval deadline has passed",
                    Map.of("reason", "APPROVAL_DEADLINE_PASSED"));
        }
        requireNoOverlap(order, tableId, order.getStartTime(), order.getEndTime());
        LocalDateTime savedAt = now.truncatedTo(ChronoUnit.MICROS);
        order.confirm(savedAt);
        return record(order, actor, "CONFIRM", ReservationStatus.PENDING, tableId, null, savedAt);
    }

    public ReservationResponse reject(long id, Actor actor, String reason) {
        Reservation order = lockOrder(id);
        requireStatus(order.getStatus() == ReservationStatus.PENDING);
        return cancel(order, actor, CancellationType.REJECTED, "REJECT", reason, times.now());
    }

    public ReservationResponse checkIn(long id, Actor actor) {
        Reservation order = lockOrder(id);
        requireStatus(order.getStatus() == ReservationStatus.CONFIRMED);
        requireCheckInWindow(order, times.now());
        long tableId = order.getTableId();
        floor.lockTableForBooking(tableId, order.getPartySize());
        LocalDateTime now = times.now();
        requireCheckInWindow(order, now);
        if (conflicts.hasCheckedInReservation(tableId)) {
            throw new ConflictException("TABLE_IN_SERVICE", "The table is still serving guests");
        }
        LocalDateTime savedAt = now.truncatedTo(ChronoUnit.MICROS);
        order.checkIn(savedAt);
        return record(order, actor, "CHECK_IN", ReservationStatus.CONFIRMED, tableId, null, savedAt);
    }

    public ReservationResponse complete(long id, Actor actor) {
        Reservation order = lockOrder(id);
        requireStatus(order.getStatus() == ReservationStatus.CHECKED_IN);
        LocalDateTime savedAt = times.now().truncatedTo(ChronoUnit.MICROS);
        order.complete(savedAt);
        return record(order, actor, "COMPLETE", ReservationStatus.CHECKED_IN, order.getTableId(), null, savedAt);
    }

    public void expire(long id, LocalDateTime now) {
        Reservation order = orders.lockById(id).orElse(null);
        if (order == null || !order.getStatus().isUnseated()
                || order.getStartTime().isAfter(times.expirationCutoff(now))) {
            return;
        }
        ReservationStatus previous = order.getStatus();
        LocalDateTime savedAt = now.truncatedTo(ChronoUnit.MICROS);
        if (previous == ReservationStatus.PENDING) {
            order.cancel(CancellationType.SYSTEM_EXPIRED, null, savedAt);
            logs.save(ReservationLog.expiration(order, previous, "SYSTEM_EXPIRED", savedAt));
        } else {
            order.markNoShow(savedAt);
            logs.save(ReservationLog.expiration(order, previous, "NO_SHOW", savedAt));
        }
    }

    private void requireCheckInWindow(Reservation order, LocalDateTime now) {
        if (!times.canCheckInAt(order.getStartTime(), now)) {
            throw new BusinessRuleException("CHECKIN_WINDOW_EXPIRED", "The reservation is outside the check-in window");
        }
    }

    public ReservationResponse cancelByStaff(long id, Actor actor, String reason) {
        Reservation order = lockOrder(id);
        requireStatus(order.getStatus().isUnseated());
        return cancel(order, actor, CancellationType.STAFF_CANCELLED, "CANCEL", reason, times.now());
    }

    public ReservationResponse cancelByCustomer(long id, long customerId, String reason) {
        Reservation order = orders.findByIdAndCustomerId(id, customerId)
                .orElseThrow(ReservationLifecycleService::notFound);
        requireStatus(order.getStatus().isUnseated());
        LocalDateTime now = times.now();
        if (now.isAfter(times.customerChangeDeadline(order.getStartTime()))) {
            throw new BusinessRuleException("CANCEL_DEADLINE_PASSED",
                    "The cancellation deadline has passed; please contact the restaurant");
        }
        return cancel(order, new Actor(customerId, UserRole.CUSTOMER), CancellationType.CUSTOMER_CANCELLED,
                "CANCEL", reason, now);
    }

    public ReservationResponse changeTable(long id, Actor actor, long newTableId) {
        Reservation order = lockOrder(id);
        ReservationStatus status = order.getStatus();
        requireStatus(status.blocksTable());
        long previousTableId = order.getTableId();
        if (previousTableId == newTableId) {
            throw new ConflictException("TABLE_NOT_AVAILABLE", "Choose a different table");
        }
        floor.lockTablesForMove(previousTableId, newTableId, order.getPartySize());
        LocalDateTime now = times.now();
        LocalDateTime start = order.getStartTime();
        LocalDateTime end = order.getEndTime();
        if (status == ReservationStatus.CHECKED_IN) {
            if (conflicts.hasCheckedInReservation(newTableId)) {
                throw new ConflictException("TABLE_IN_SERVICE", "The destination table is still serving guests");
            }
            // The assigned slot remains intact. A checked-in party also needs the destination at the move time.
            if (now.isBefore(start)) start = now;
            if (!now.isBefore(end)) end = now.plusNanos(1_000);
        }
        requireNoOverlap(order, newTableId, start, end);
        LocalDateTime savedAt = now.truncatedTo(ChronoUnit.MICROS);
        order.changeTable(newTableId, savedAt);
        return record(order, actor, "CHANGE_TABLE", status, previousTableId, null, savedAt);
    }

    private ReservationResponse cancel(Reservation order, Actor actor, CancellationType type, String action,
                                       String reason, LocalDateTime now) {
        ReservationStatus oldStatus = order.getStatus();
        LocalDateTime savedAt = now.truncatedTo(ChronoUnit.MICROS);
        order.cancel(type, reason, savedAt);
        return record(order, actor, action, oldStatus, order.getTableId(), reason, savedAt);
    }

    private ReservationResponse record(Reservation order, Actor actor, String action, ReservationStatus oldStatus,
                                       long oldTableId, String reason, LocalDateTime now) {
        logs.save(ReservationLog.record(order, actor.id(), actor.role(), action, oldStatus, oldTableId, reason, now));
        return read.response(order);
    }

    private void requireNoOverlap(Reservation order, long tableId, LocalDateTime start, LocalDateTime end) {
        if (conflicts.hasOtherTableConflict(tableId, order.getId(), start, end)) {
            throw new ConflictException("TABLE_ALREADY_BOOKED", "The table has an overlapping reservation");
        }
    }

    private Reservation lockOrder(long id) {
        return orders.lockById(id).orElseThrow(ReservationLifecycleService::notFound);
    }

    private static void requireStatus(boolean allowed) {
        if (!allowed) {
            throw new ConflictException("INVALID_STATUS_TRANSITION", "The current reservation status does not allow this action");
        }
    }

    private static ResourceNotFoundException notFound() {
        return new ResourceNotFoundException("RESERVATION_NOT_FOUND", "Reservation not found");
    }

    public record Actor(long id, UserRole role) {}
}
