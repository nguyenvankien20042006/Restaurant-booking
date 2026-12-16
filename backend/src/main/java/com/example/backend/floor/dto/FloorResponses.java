package com.example.backend.floor.dto;

import com.example.backend.booking.service.ReservationService;
import com.example.backend.floor.domain.TableStatus;
import com.example.backend.floor.entity.Area;
import com.example.backend.floor.entity.DiningTable;

import java.time.OffsetDateTime;
import java.util.List;

public final class FloorResponses {
    private FloorResponses() {}

    public record AreaResponse(long id, String name, String description, int sortOrder, boolean active) {
        public static AreaResponse from(Area area) {
            return new AreaResponse(area.getId(), area.getName(), area.getDescription(), area.getSortOrder(),
                    area.isActive());
        }
    }

    public record TableResponse(long id, long areaId, String code, int capacity,
                                Integer positionX, Integer positionY, String note, TableStatus status) {
        public static TableResponse from(DiningTable table, boolean includeNote) {
            return new TableResponse(table.getId(), table.getArea().getId(), table.getCode(), table.getCapacity(),
                    table.getPositionX(), table.getPositionY(), includeNote ? table.getNote() : null, table.getStatus());
        }
    }

    public record TableReference(long id, String code, long areaId, String areaName, int capacity, boolean bookable) {
        public static TableReference from(DiningTable table) {
            return new TableReference(table.getId(), table.getCode(), table.getArea().getId(), table.getArea().getName(),
                    table.getCapacity(), table.isBookable());
        }
    }

    public record StatusResponse(TableResponse table, List<AffectedReservation> affectedReservations) {}

    public record AffectedReservation(long id, String code, OffsetDateTime startTime, int partySize, String status,
                                      boolean needsTableChange) {
        public static AffectedReservation from(ReservationService.TableReservation reservation) {
            return new AffectedReservation(reservation.id(), reservation.code(), reservation.startTime(),
                    reservation.partySize(), reservation.status().name(), true);
        }
    }
}
