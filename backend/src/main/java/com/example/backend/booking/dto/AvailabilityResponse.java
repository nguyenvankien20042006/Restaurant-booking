package com.example.backend.booking.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.OffsetDateTime;
import java.util.List;

public record AvailabilityResponse(
        OffsetDateTime startTime,
        OffsetDateTime endTime,
        int partySize,
        Long areaId,
        @Schema(description = "Tables grouped by areaId in floor order, then sorted by capacity within each area")
        List<Table> tables,
        List<Alternative> alternatives,
        String guidance
) {
    public record Table(long id, String code, int capacity, long areaId, String areaName) {}

    public record Alternative(long areaId, String areaName, OffsetDateTime startTime, OffsetDateTime endTime,
                              List<Table> tables) {}
}
