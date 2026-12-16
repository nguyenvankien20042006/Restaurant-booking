package com.example.backend.booking.repository;

import com.example.backend.booking.entity.Reservation;
import com.example.backend.booking.entity.ReservationStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    boolean existsByTableId(long tableId);

    boolean existsByTableIdAndStatus(long tableId, ReservationStatus status);

    boolean existsByTableIdAndStatusIn(long tableId, Collection<ReservationStatus> statuses);

    boolean existsByTableIdAndStatusInAndStartTimeGreaterThanEqualAndPartySizeGreaterThan(
            long tableId, Collection<ReservationStatus> statuses, LocalDateTime start, int capacity);

    List<Reservation> findByTableIdAndStatusInAndStartTimeGreaterThanEqualOrderByStartTimeAscIdAsc(
            long tableId, Collection<ReservationStatus> statuses, LocalDateTime start);

    boolean existsByTableIdAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
            long tableId, Collection<ReservationStatus> statuses, LocalDateTime end, LocalDateTime start);

    boolean existsByCustomerIdAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
            long customerId, Collection<ReservationStatus> statuses, LocalDateTime end, LocalDateTime start);
}
