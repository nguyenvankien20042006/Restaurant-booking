package com.example.backend.booking.dto;

import com.example.backend.booking.entity.ReservationStatus;

import java.time.OffsetDateTime;
import java.util.List;

public record FloorMapResponse(OffsetDateTime at, List<Table> tables) {
    public enum Status { INACTIVE, IN_SERVICE, BOOKED, FREE }

    public record Table(long id, String code, long areaId, String areaName, int capacity, Status status,
                        Slot current, Slot next, Slot nextConfirmedWarning) {}

    public record Slot(long id, String code, ReservationStatus status, OffsetDateTime startTime,
                       OffsetDateTime endTime, int partySize) {}
}
