package com.example.backend.booking.repository;

import com.example.backend.booking.entity.Reservation;
import com.example.backend.booking.entity.ReservationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    boolean existsByTableId(long tableId);

    boolean existsByTableIdAndStatus(long tableId, ReservationStatus status);

    boolean existsByTableIdAndStatusIn(long tableId, Collection<ReservationStatus> statuses);

    boolean existsByTableIdAndStatusInAndEndTimeGreaterThanAndPartySizeGreaterThan(
            long tableId, Collection<ReservationStatus> statuses, LocalDateTime now, int capacity);

    List<Reservation> findByTableIdAndStatusInAndEndTimeGreaterThanOrderByStartTimeAscIdAsc(
            long tableId, Collection<ReservationStatus> statuses, LocalDateTime now);

    boolean existsByTableIdAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
            long tableId, Collection<ReservationStatus> statuses, LocalDateTime end, LocalDateTime start);

    boolean existsByCustomerIdAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
            long customerId, Collection<ReservationStatus> statuses, LocalDateTime end, LocalDateTime start);

    @Query("""
            select r.tableId as tableId, r.startTime as startTime, r.endTime as endTime
            from Reservation r
            where r.tableId in :tableIds and r.status in :statuses
              and r.startTime < :end and r.endTime > :start
            """)
    List<TableInterval> findBlockingIntervals(Collection<Long> tableIds, Collection<ReservationStatus> statuses,
                                              LocalDateTime start, LocalDateTime end);

    interface TableInterval {
        long getTableId();
        LocalDateTime getStartTime();
        LocalDateTime getEndTime();
    }
}
