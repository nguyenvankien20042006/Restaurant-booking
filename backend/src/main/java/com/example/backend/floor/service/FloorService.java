package com.example.backend.floor.service;

import com.example.backend.booking.service.ReservationService;
import com.example.backend.floor.domain.TableStatus;
import com.example.backend.floor.dto.FloorRequests.AreaRequest;
import com.example.backend.floor.dto.FloorRequests.TableRequest;
import com.example.backend.floor.dto.FloorResponses.AffectedReservation;
import com.example.backend.floor.dto.FloorResponses.AreaResponse;
import com.example.backend.floor.dto.FloorResponses.StatusResponse;
import com.example.backend.floor.dto.FloorResponses.TableReference;
import com.example.backend.floor.dto.FloorResponses.TableResponse;
import com.example.backend.common.exception.ConflictException;
import com.example.backend.common.exception.ResourceNotFoundException;
import com.example.backend.common.exception.ValidationException;
import com.example.backend.floor.entity.Area;
import com.example.backend.floor.entity.DiningTable;
import com.example.backend.floor.repository.AreaRepository;
import com.example.backend.floor.repository.DiningTableRepository;
import lombok.RequiredArgsConstructor;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Supplier;
import java.util.regex.Pattern;

@Service
@Profile("!health")
@RequiredArgsConstructor
@Transactional(isolation = Isolation.READ_COMMITTED)
public class FloorService {
    private static final ZoneId RESTAURANT_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final Pattern TABLE_CODE = Pattern.compile("[A-Za-z0-9-]{2,20}");

    private final AreaRepository areas;
    private final DiningTableRepository tables;
    private final ReservationService reservations;
    private final Clock clock;

    @Transactional(readOnly = true)
    public List<AreaResponse> listAreas(boolean publicOnly) {
        List<Area> result = publicOnly ? areas.findByActiveTrueAndDeletedAtIsNullOrderBySortOrderAscIdAsc()
                : areas.findByDeletedAtIsNullOrderBySortOrderAscIdAsc();
        return result.stream().map(AreaResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public AreaResponse getArea(long id) {
        return AreaResponse.from(areas.findByIdAndDeletedAtIsNull(id).orElseThrow(() -> areaNotFound(id)));
    }

    public AreaResponse createArea(AreaRequest request) {
        String name = request.name().strip();
        requireUniqueAreaName(name, null);
        Area area = new Area(name, request.description(), request.sortOrder() == null ? 0 : request.sortOrder(),
                request.active() == null || request.active());
        return persistArea(area);
    }

    public AreaResponse updateArea(long id, AreaRequest request) {
        Area area = lockArea(id);
        boolean active = request.active() == null ? area.isActive() : request.active();
        if (!active && tables.existsByAreaIdAndStatusAndDeletedAtIsNull(id, TableStatus.ACTIVE)) {
            throw new ConflictException("AREA_HAS_ACTIVE_TABLES", "Deactivate the remaining tables first");
        }
        String name = request.name().strip();
        requireUniqueAreaName(name, id);
        int sortOrder = request.sortOrder() == null ? area.getSortOrder() : request.sortOrder();
        area.update(name, request.description(), sortOrder, active);
        return persistArea(area);
    }

    public void deleteArea(long id) {
        Area area = lockArea(id);
        if (tables.existsByAreaIdAndDeletedAtIsNull(id)) {
            throw new ConflictException("AREA_NOT_EMPTY", "Delete or move the remaining tables first");
        }
        if (tables.existsByAreaId(id)) {
            area.archive(now());
        } else {
            areas.delete(area);
        }
    }

    @Transactional(readOnly = true)
    public List<TableResponse> listPublicTables(Long areaId, Integer minCapacity) {
        if (areaId != null && areaId <= 0) {
            throw new ValidationException("Invalid areaId", Map.of("areaId", "Must be positive"));
        }
        if (minCapacity != null && (minCapacity < 1 || minCapacity > 20)) {
            throw new ValidationException("Invalid minCapacity",
                    Map.of("minCapacity", "Must be between 1 and 20"));
        }
        return tables.findPublicTables(TableStatus.ACTIVE, areaId, minCapacity == null ? 1 : minCapacity)
                .stream().map(table -> TableResponse.from(table, false)).toList();
    }

    @Transactional(readOnly = true)
    public List<TableResponse> listAdminTables() {
        return tables.findByDeletedAtIsNullOrderByCodeAsc().stream()
                .map(table -> TableResponse.from(table, true)).toList();
    }

    @Transactional(readOnly = true)
    public TableResponse getTable(long id) {
        return TableResponse.from(tables.findByIdAndDeletedAtIsNull(id).orElseThrow(() -> tableNotFound(id)), true);
    }

    @Transactional(readOnly = true)
    public List<TableReference> findTableReferences(Collection<Long> ids) {
        return ids.isEmpty() ? List.of() : tables.findByIdIn(ids).stream().map(TableReference::from).toList();
    }

    @Transactional(readOnly = true)
    public List<Long> findTableIdsByArea(long areaId) {
        return tables.findIdsByAreaId(areaId);
    }

    @Transactional(readOnly = true)
    public List<TableReference> findFloorMapTables(Long areaId) {
        return tables.findFloorMapTables(areaId).stream().map(TableReference::from).toList();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public TableReference lockTableForBooking(long id, int partySize) {
        DiningTable table = tables.lockCurrentTable(id).orElseThrow(FloorService::unavailableTable);
        requireBookable(table, partySize);
        return TableReference.from(table);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void lockTablesForMove(long fromId, long toId, int partySize) {
        // Take both locks in ID order, including the previous table of an affected reservation.
        DiningTable first = tables.lockTableIncludingArchived(Math.min(fromId, toId))
                .orElseThrow(FloorService::unavailableTable);
        DiningTable second = tables.lockTableIncludingArchived(Math.max(fromId, toId))
                .orElseThrow(FloorService::unavailableTable);
        requireBookable(toId == first.getId() ? first : second, partySize);
    }

    private static void requireBookable(DiningTable table, int partySize) {
        if (!table.isBookable() || table.getCapacity() < partySize) {
            throw unavailableTable();
        }
    }

    public TableResponse createTable(TableRequest request) {
        String code = normalizeCode(request.code());
        Area area = lockArea(request.areaId());
        requireActiveArea(area, TableStatus.ACTIVE);
        return persistTable(new DiningTable(area, code, request.capacity(), request.positionX(), request.positionY(),
                request.note(), TableStatus.ACTIVE));
    }

    public TableResponse updateTable(long id, TableRequest request) {
        DiningTable table = lockTable(id);
        String code = normalizeCode(request.code());
        Area area = lockArea(request.areaId());
        requireActiveArea(area, table.getStatus());
        if (request.capacity() < table.getCapacity()
                && reservations.hasFuturePartyOverCapacity(id, now(), request.capacity())) {
            throw new ConflictException("TABLE_CAPACITY_CONFLICT", "A future reservation exceeds the new capacity");
        }
        table.update(area, code, request.capacity(), request.positionX(), request.positionY(), request.note());
        return persistTable(table);
    }

    public StatusResponse changeTableStatus(long id, TableStatus status) {
        DiningTable table = lockTable(id);
        if (status == TableStatus.ACTIVE) {
            requireActiveArea(lockArea(table.getArea().getId()), status);
            table.changeStatus(status);
            return new StatusResponse(TableResponse.from(table, true), List.of());
        }
        if (reservations.hasCheckedInReservation(id)) {
            throw new ConflictException("TABLE_IN_SERVICE", "A checked-in reservation is still using the table");
        }
        table.changeStatus(status);
        var affected = reservations.futureReservationsForTable(id, now()).stream()
                .map(AffectedReservation::from).toList();
        return new StatusResponse(TableResponse.from(table, true), affected);
    }

    public void deleteTable(long id) {
        DiningTable table = lockTable(id);
        if (reservations.hasUnfinishedReservation(id)) {
            throw new ConflictException("TABLE_HAS_UNFINISHED_RESERVATIONS", "The table has unfinished reservations");
        }
        if (reservations.hasTableHistory(id)) {
            table.archive(now());
        } else {
            tables.delete(table);
        }
    }

    private AreaResponse persistArea(Area area) {
        return saveUnique(() -> AreaResponse.from(areas.saveAndFlush(area)), "uk_floor_area_name",
                "AREA_NAME_EXISTS", "Area name already exists");
    }

    private TableResponse persistTable(DiningTable table) {
        return saveUnique(() -> TableResponse.from(tables.saveAndFlush(table), true), "uk_floor_table_code",
                "TABLE_CODE_EXISTS", "Table code already exists");
    }

    private static <T> T saveUnique(Supplier<T> save, String constraint, String code, String message) {
        try {
            return save.get();
        } catch (DataIntegrityViolationException ex) {
            if (ex.getCause() instanceof ConstraintViolationException violation && violation.getConstraintName() != null
                    && violation.getConstraintName().toLowerCase(Locale.ROOT).contains(constraint)) {
                throw new ConflictException(code, message);
            }
            throw ex;
        }
    }

    private void requireUniqueAreaName(String name, Long id) {
        if (areas.hasAnotherWithName(name, id)) {
            throw new ConflictException("AREA_NAME_EXISTS", "Area name already exists");
        }
    }

    private static String normalizeCode(String value) {
        String code = value.strip();
        if (!TABLE_CODE.matcher(code).matches()) {
            throw new ValidationException("Invalid table code",
                    Map.of("code", "Use 2 to 20 letters A-Z, digits or hyphens"));
        }
        return code.toUpperCase(Locale.ROOT);
    }

    private static void requireActiveArea(Area area, TableStatus status) {
        if (status == TableStatus.ACTIVE && !area.isActive()) {
            throw new ConflictException("AREA_INACTIVE", "An active table requires an active area");
        }
    }

    private Area lockArea(long id) {
        return areas.lockCurrentArea(id).orElseThrow(() -> areaNotFound(id));
    }

    private DiningTable lockTable(long id) {
        return tables.lockCurrentTable(id).orElseThrow(() -> tableNotFound(id));
    }

    private static ResourceNotFoundException areaNotFound(long id) {
        return new ResourceNotFoundException("RESOURCE_NOT_FOUND", "Area " + id + " not found");
    }

    private static ResourceNotFoundException tableNotFound(long id) {
        return new ResourceNotFoundException("RESOURCE_NOT_FOUND", "Table " + id + " not found");
    }

    private static ConflictException unavailableTable() {
        return new ConflictException("TABLE_NOT_AVAILABLE", "The table is not available for this party");
    }

    private LocalDateTime now() {
        return LocalDateTime.ofInstant(clock.instant(), RESTAURANT_ZONE);
    }
}
