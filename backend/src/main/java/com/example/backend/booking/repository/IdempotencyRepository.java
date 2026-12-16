package com.example.backend.booking.repository;

import com.example.backend.booking.entity.IdempotencyRecord;
import org.springframework.data.repository.Repository;

import java.util.Optional;

public interface IdempotencyRepository extends Repository<IdempotencyRecord, Long> {
    Optional<IdempotencyRecord> findByCallerIdAndEndpointAndRequestKey(long callerId, String endpoint, String requestKey);

    IdempotencyRecord save(IdempotencyRecord record);
}
