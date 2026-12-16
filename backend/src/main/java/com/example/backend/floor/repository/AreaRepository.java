package com.example.backend.floor.repository;

import com.example.backend.floor.entity.Area;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface AreaRepository extends JpaRepository<Area, Long> {
    List<Area> findByDeletedAtIsNullOrderBySortOrderAscIdAsc();

    List<Area> findByActiveTrueAndDeletedAtIsNullOrderBySortOrderAscIdAsc();

    Optional<Area> findByIdAndDeletedAtIsNull(long id);

    @Query("select count(a) > 0 from Area a where lower(a.name) = lower(:name) and (:id is null or a.id <> :id)")
    boolean hasAnotherWithName(String name, Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Area a where a.id = :id and a.deletedAt is null")
    Optional<Area> lockCurrentArea(long id);
}
