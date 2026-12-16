package com.example.backend.booking.repository;

import com.example.backend.booking.entity.ReservationLog;
import org.springframework.data.repository.Repository;

public interface ReservationLogRepository extends Repository<ReservationLog, Long> {
    ReservationLog save(ReservationLog entry);

    boolean existsByPreviousTableIdOrNewTableId(long previousTableId, long newTableId);
}
