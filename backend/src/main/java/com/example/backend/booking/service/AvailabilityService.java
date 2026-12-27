package com.example.backend.booking.service;

import com.example.backend.booking.dto.AvailabilityResponse;
import com.example.backend.booking.dto.AvailabilityResponse.Alternative;
import com.example.backend.booking.dto.AvailabilityResponse.Table;
import com.example.backend.booking.repository.ReservationRepository.TableInterval;
import com.example.backend.common.exception.BusinessRuleException;
import com.example.backend.common.exception.ValidationException;
import com.example.backend.floor.dto.FloorResponses.AreaResponse;
import com.example.backend.floor.dto.FloorResponses.TableResponse;
import com.example.backend.floor.service.FloorService;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Profile("!health")
@Transactional(readOnly = true)
public class AvailabilityService {

    private static final List<Integer> ALTERNATIVE_OFFSETS = List.of(-30, 30, -60, 60, -90, 90);
    private static final String NO_AVAILABILITY = "Không còn bàn phù hợp. Vui lòng đổi ngày, giờ hoặc khu vực.";
    private static final Comparator<TableResponse> TABLE_ORDER = Comparator.comparingInt(TableResponse::capacity)
            .thenComparing(TableResponse::code).thenComparingLong(TableResponse::id);

    private final BookingTimePolicy timePolicy;
    private final FloorService floor;
    private final ReservationService reservations;

    public AvailabilityService(BookingTimePolicy timePolicy, FloorService floor, ReservationService reservations) {
        this.timePolicy = timePolicy;
        this.floor = floor;
        this.reservations = reservations;
    }

    @Transactional(readOnly = true, noRollbackFor = BusinessRuleException.class)
    public AvailabilityResponse search(LocalDateTime start, int partySize, Long areaId) {
        if (partySize < 1 || partySize > 20) {
            throw new ValidationException("Invalid partySize", Map.of("partySize", "Must be between 1 and 20"));
        }
        if (areaId != null && areaId <= 0) {
            throw new ValidationException("Invalid areaId", Map.of("areaId", "Must be positive"));
        }

        LocalDateTime now = timePolicy.now();
        timePolicy.requireAllowed(start, now);
        Slot requested = slot(start);
        List<Slot> shifts = ALTERNATIVE_OFFSETS.stream().map(start::plusMinutes)
                .filter(shift -> timePolicy.allows(shift, now)).map(this::slot).toList();

        List<TableResponse> catalog = floor.listPublicTables(null, partySize);
        Map<Long, List<TableResponse>> byArea = catalog.stream().collect(Collectors.groupingBy(TableResponse::areaId));
        List<CandidateArea> areas = floor.listAreas(true).stream().filter(area -> byArea.containsKey(area.id()))
                .map(area -> new CandidateArea(area, byArea.get(area.id()).stream().sorted(TABLE_ORDER).toList()))
                .toList();

        LocalDateTime earliest = requested.start();
        LocalDateTime latest = requested.end();
        for (Slot shift : shifts) {
            if (shift.start().isBefore(earliest)) earliest = shift.start();
            if (shift.end().isAfter(latest)) latest = shift.end();
        }
        Map<Long, List<TableInterval>> occupied = reservations.findBlockingIntervals(
                        catalog.stream().map(TableResponse::id).toList(), earliest, latest).stream()
                .collect(Collectors.groupingBy(TableInterval::getTableId));

        List<CandidateArea> primary = areas.stream().filter(area -> area.matches(areaId)).toList();
        List<Table> available = primary.stream().flatMap(area -> availableTables(area, requested, occupied).stream())
                .toList();

        List<Alternative> alternatives = available.isEmpty()
                ? alternatives(areas, primary, requested, shifts, occupied, areaId)
                : List.of();
        String guidance = available.isEmpty() && alternatives.isEmpty() ? NO_AVAILABILITY : null;
        return new AvailabilityResponse(toOffset(requested.start()), toOffset(requested.end()),
                partySize, areaId, available, alternatives, guidance);
    }

    private static List<Alternative> alternatives(List<CandidateArea> areas, List<CandidateArea> primary,
                                                   Slot requested, List<Slot> shifts,
                                                   Map<Long, List<TableInterval>> occupied, Long areaId) {
        List<Alternative> result = new ArrayList<>();
        for (Slot shift : shifts) {
            for (CandidateArea area : primary) {
                addAlternative(result, area, shift, occupied);
            }
        }
        if (areaId != null) {
            for (CandidateArea area : areas) {
                if (!area.matches(areaId)) {
                    addAlternative(result, area, requested, occupied);
                }
            }
        }
        return result;
    }

    private static void addAlternative(List<Alternative> result, CandidateArea area, Slot slot,
                                       Map<Long, List<TableInterval>> occupied) {
        List<Table> tables = availableTables(area, slot, occupied);
        if (!tables.isEmpty()) {
            result.add(new Alternative(area.area().id(), area.area().name(), toOffset(slot.start()),
                    toOffset(slot.end()), tables));
        }
    }

    private static List<Table> availableTables(CandidateArea group, Slot slot, Map<Long, List<TableInterval>> occupied) {
        return group.tables().stream()
                .filter(table -> occupied.getOrDefault(table.id(), List.of()).stream().noneMatch(slot::overlaps))
                .map(table -> new Table(table.id(), table.code(), table.capacity(), group.area().id(), group.area().name()))
                .toList();
    }

    private Slot slot(LocalDateTime start) {
        return new Slot(start, timePolicy.endTime(start));
    }

    private static OffsetDateTime toOffset(LocalDateTime time) {
        return time.atZone(BookingTimePolicy.RESTAURANT_ZONE).toOffsetDateTime();
    }

    private record CandidateArea(AreaResponse area, List<TableResponse> tables) {
        boolean matches(Long areaId) {
            return areaId == null || area.id() == areaId;
        }
    }

    private record Slot(LocalDateTime start, LocalDateTime end) {
        boolean overlaps(TableInterval interval) {
            return start.isBefore(interval.getEndTime()) && interval.getStartTime().isBefore(end);
        }
    }
}
