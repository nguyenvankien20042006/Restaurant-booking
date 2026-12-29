package com.example.backend.booking.service;

import com.example.backend.booking.entity.ReservationStatus;
import com.example.backend.booking.repository.ReservationLogRepository;
import com.example.backend.booking.repository.ReservationRepository;
import com.example.backend.booking.repository.ReservationRepository.TableInterval;
import org.springframework.context.annotation.Profile;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.Collection;
import java.util.List;
import java.util.Set;

@Service
@Profile("!health")
@Transactional(readOnly = true)
public class ReservationService {

    private static final Set<ReservationStatus> BLOCKING_STATUSES = Set.of(
            ReservationStatus.PENDING, ReservationStatus.CONFIRMED, ReservationStatus.CHECKED_IN);
    private static final Set<ReservationStatus> UNSEATED_STATUSES = Set.of(
            ReservationStatus.PENDING, ReservationStatus.CONFIRMED);
    private static final ZoneId RESTAURANT_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final ReservationRepository repository;
    private final ReservationLogRepository logs;

    public ReservationService(ReservationRepository repository, ReservationLogRepository logs) {
        this.repository = repository;
        this.logs = logs;
    }

    public boolean hasTableConflict(long tableId, LocalDateTime start, LocalDateTime end) {
        validateInterval(start, end);
        return repository.existsByTableIdAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
                tableId, BLOCKING_STATUSES, end, start);
    }

    public boolean hasOtherTableConflict(long tableId, long reservationId, LocalDateTime start, LocalDateTime end) {
        validateInterval(start, end);
        return repository.existsByTableIdAndIdNotAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
                tableId, reservationId, BLOCKING_STATUSES, end, start);
    }

    public boolean hasCustomerConflict(long customerId, LocalDateTime start, LocalDateTime end) {
        validateInterval(start, end);
        return repository.existsByCustomerIdAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
                customerId, BLOCKING_STATUSES, end, start);
    }

    public java.util.Optional<OverlappingReservation> findCustomerConflict(long customerId, LocalDateTime start,
                                                                           LocalDateTime end) {
        validateInterval(start, end);
        return repository
                .findFirstByCustomerIdAndStatusInAndStartTimeLessThanAndEndTimeGreaterThanOrderByStartTimeAscIdAsc(
                        customerId, BLOCKING_STATUSES, end, start)
                .map(r -> new OverlappingReservation(
                        r.getCode(),
                        r.getStartTime().atZone(RESTAURANT_ZONE).toOffsetDateTime(),
                        r.getEndTime().atZone(RESTAURANT_ZONE).toOffsetDateTime()));
    }

    public boolean hasTableHistory(long tableId) {
        return repository.existsByTableId(tableId) || logs.existsByPreviousTableIdOrNewTableId(tableId, tableId);
    }

    public long countFutureReservations(long customerId, LocalDateTime now) {
        return repository.countByCustomerIdAndStatusInAndStartTimeGreaterThan(customerId, UNSEATED_STATUSES, now);
    }

    public List<TableInterval> findBlockingIntervals(Collection<Long> tableIds, LocalDateTime start, LocalDateTime end) {
        validateInterval(start, end);
        return tableIds.isEmpty() ? List.of() : repository.findBlockingIntervals(tableIds, BLOCKING_STATUSES, start, end);
    }

    public boolean hasUnfinishedReservation(long tableId) {
        return repository.existsByTableIdAndStatusIn(tableId, BLOCKING_STATUSES);
    }

    public boolean hasCheckedInReservation(long tableId) {
        return repository.existsByTableIdAndStatus(tableId, ReservationStatus.CHECKED_IN);
    }

    public List<Long> findExpiringIds(long afterId, LocalDateTime cutoff, int limit) {
        return repository.findExpiringIds(afterId, UNSEATED_STATUSES, cutoff, PageRequest.of(0, limit));
    }

    public boolean hasFuturePartyOverCapacity(long tableId, LocalDateTime now, int capacity) {
        return repository.existsByTableIdAndStatusInAndEndTimeGreaterThanAndPartySizeGreaterThan(
                tableId, BLOCKING_STATUSES, now, capacity);
    }

    public List<TableReservation> futureReservationsForTable(long tableId, LocalDateTime now) {
        return repository.findByTableIdAndStatusInAndEndTimeGreaterThanOrderByStartTimeAscIdAsc(
                        tableId, UNSEATED_STATUSES, now).stream()
                .map(r -> new TableReservation(r.getId(), r.getCode(),
                        r.getStartTime().atZone(RESTAURANT_ZONE).toOffsetDateTime(), r.getPartySize(), r.getStatus()))
                .toList();
    }

    public record TableReservation(long id, String code, OffsetDateTime startTime, int partySize,
                                   ReservationStatus status) {}

    public record OverlappingReservation(String code, OffsetDateTime startTime, OffsetDateTime endTime) {}

    private static void validateInterval(LocalDateTime start, LocalDateTime end) {
        if (!start.isBefore(end)) {
            throw new IllegalArgumentException("The reservation end must be after its start");
        }
    }
}
