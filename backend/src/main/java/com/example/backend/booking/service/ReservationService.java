package com.example.backend.booking.service;

import com.example.backend.booking.entity.ReservationStatus;
import com.example.backend.booking.repository.ReservationRepository;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Set;

@Service
@Profile("!health")
@Transactional(readOnly = true)
public class ReservationService {

    private static final Set<ReservationStatus> BLOCKING_STATUSES = Set.of(
            ReservationStatus.PENDING, ReservationStatus.CONFIRMED, ReservationStatus.CHECKED_IN);

    private final ReservationRepository repository;

    public ReservationService(ReservationRepository repository) {
        this.repository = repository;
    }

    public boolean hasTableConflict(long tableId, LocalDateTime start, LocalDateTime end) {
        validateInterval(start, end);
        return repository.existsByTableIdAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
                tableId, BLOCKING_STATUSES, end, start);
    }

    public boolean hasCustomerConflict(long customerId, LocalDateTime start, LocalDateTime end) {
        validateInterval(start, end);
        return repository.existsByCustomerIdAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
                customerId, BLOCKING_STATUSES, end, start);
    }

    private static void validateInterval(LocalDateTime start, LocalDateTime end) {
        if (!start.isBefore(end)) {
            throw new IllegalArgumentException("The reservation end must be after its start");
        }
    }
}
