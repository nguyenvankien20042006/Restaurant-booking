package com.example.backend.floor.repository;

import com.example.backend.floor.domain.TableStatus;
import com.example.backend.floor.entity.DiningTable;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface DiningTableRepository extends JpaRepository<DiningTable, Long> {
    @EntityGraph(attributePaths = "area")
    List<DiningTable> findByIdIn(Collection<Long> ids);

    @Query("select t.id from DiningTable t where t.area.id = :areaId")
    List<Long> findIdsByAreaId(long areaId);

    List<DiningTable> findByDeletedAtIsNullOrderByCodeAsc();

    @Query("""
            select t from DiningTable t join fetch t.area a
            where t.deletedAt is null and (:areaId is null or a.id = :areaId)
            order by a.sortOrder, a.id, t.code
            """)
    List<DiningTable> findFloorMapTables(Long areaId);

    Optional<DiningTable> findByIdAndDeletedAtIsNull(long id);

    boolean existsByAreaIdAndDeletedAtIsNull(long areaId);

    boolean existsByAreaIdAndStatusAndDeletedAtIsNull(long areaId, TableStatus status);

    boolean existsByAreaId(long areaId);

    @Query("""
            select t from DiningTable t join t.area a
            where a.active = true and a.deletedAt is null and t.deletedAt is null and t.status = :status
              and (:areaId is null or a.id = :areaId) and t.capacity >= :minCapacity
            order by a.sortOrder, a.id, t.code
            """)
    List<DiningTable> findPublicTables(TableStatus status, Long areaId, int minCapacity);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from DiningTable t where t.id = :id and t.deletedAt is null")
    Optional<DiningTable> lockCurrentTable(long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from DiningTable t where t.id = :id")
    Optional<DiningTable> lockTableIncludingArchived(long id);
}
