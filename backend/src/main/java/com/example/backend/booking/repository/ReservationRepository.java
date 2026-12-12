package com.example.backend.booking.repository;

import com.example.backend.booking.entity.Reservation;
import com.example.backend.booking.entity.ReservationStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    boolean existsByTableIdAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
            long tableId, Collection<ReservationStatus> statuses, LocalDateTime end, LocalDateTime start);

    boolean existsByCustomerIdAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
            long customerId, Collection<ReservationStatus> statuses, LocalDateTime end, LocalDateTime start);
}
