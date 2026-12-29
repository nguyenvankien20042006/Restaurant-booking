package com.example.backend.booking.repository;

import com.example.backend.booking.entity.Reservation;
import com.example.backend.booking.entity.ReservationStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ReservationRepository extends JpaRepository<Reservation, Long>, JpaSpecificationExecutor<Reservation> {

    boolean existsByTableId(long tableId);

    Optional<Reservation> findByCodeAndCustomerId(String code, long customerId);

    Optional<Reservation> findByCode(String code);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Reservation> findByIdAndCustomerId(long id, long customerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Reservation r where r.id = :id")
    Optional<Reservation> lockById(long id);

    @Query("""
            select r.id from Reservation r
            where r.id > :afterId and r.status in :statuses and r.startTime <= :cutoff
            order by r.id
            """)
    List<Long> findExpiringIds(long afterId, Collection<ReservationStatus> statuses, LocalDateTime cutoff,
                              Pageable page);

    @Query("""
            select r from Reservation r
            where r.startTime >= :start and r.startTime < :end
              and (r.code = :code or r.contactPhone = :phone)
            order by r.startTime, r.id
            """)
    List<Reservation> lookupForCheckIn(LocalDateTime start, LocalDateTime end, String code, String phone);

    @Query("""
            select r from Reservation r where r.tableId in :tableIds
              and (r.status = :servingStatus or (r.status in :unseatedStatuses
                   and r.startTime >= :start and r.startTime < :end))
            order by r.startTime, r.id
            """)
    List<Reservation> findFloorMapOrders(Collection<Long> tableIds, ReservationStatus servingStatus,
                                         Collection<ReservationStatus> unseatedStatuses,
                                         LocalDateTime start, LocalDateTime end);

    @Query("""
            select r from Reservation r where r.customerId = :customerId
              and (:status is null or r.status = :status)
            """)
    Page<Reservation> findCustomerOrders(long customerId, ReservationStatus status, Pageable page);

    List<Reservation> findByCustomerIdAndStatusInAndStartTimeGreaterThanOrderByStartTimeAsc(
            long customerId, Collection<ReservationStatus> statuses, LocalDateTime now);

    long countByCustomerIdAndStatusInAndStartTimeGreaterThan(long customerId,
                                                              Collection<ReservationStatus> statuses,
                                                              LocalDateTime now);

    boolean existsByTableIdAndStatus(long tableId, ReservationStatus status);

    boolean existsByTableIdAndStatusIn(long tableId, Collection<ReservationStatus> statuses);

    boolean existsByTableIdAndStatusInAndEndTimeGreaterThanAndPartySizeGreaterThan(
            long tableId, Collection<ReservationStatus> statuses, LocalDateTime now, int capacity);

    List<Reservation> findByTableIdAndStatusInAndEndTimeGreaterThanOrderByStartTimeAscIdAsc(
            long tableId, Collection<ReservationStatus> statuses, LocalDateTime now);

    boolean existsByTableIdAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
            long tableId, Collection<ReservationStatus> statuses, LocalDateTime end, LocalDateTime start);

    boolean existsByTableIdAndIdNotAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
            long tableId, long reservationId, Collection<ReservationStatus> statuses, LocalDateTime end, LocalDateTime start);

    boolean existsByCustomerIdAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
            long customerId, Collection<ReservationStatus> statuses, LocalDateTime end, LocalDateTime start);

    Optional<Reservation> findFirstByCustomerIdAndStatusInAndStartTimeLessThanAndEndTimeGreaterThanOrderByStartTimeAscIdAsc(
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
