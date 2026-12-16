package com.example.backend.booking.dto;

import com.example.backend.booking.entity.ReservationStatus;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public final class StaffReservationResponses {
    private StaffReservationResponses() {}

    public record Summary(long id, String code, long tableId, String tableCode, long areaId, String areaName,
                          OffsetDateTime startTime, OffsetDateTime endTime, int partySize, String contactName,
                          String contactPhone, ReservationStatus status, boolean needsTableChange) {}

    public record Page(LocalDate date, List<Summary> items, int page, int size, long totalElements, int totalPages) {}

    public record Detail(ReservationResponse reservation, boolean needsTableChange, OffsetDateTime approvalDeadline,
                         CheckInWindow checkInWindow, List<ItemWarning> itemWarnings) {}

    public record CheckInWindow(OffsetDateTime opensAt, OffsetDateTime closesAt) {}

    public record CheckInMatch(Summary order, CheckInWindow window) {}

    public record ItemWarning(long menuItemId, String itemName, String code) {}

    public record Log(long id, Long actorId, String actorRole, String action, ReservationStatus oldStatus,
                      ReservationStatus newStatus, Long previousTableId, String previousTableCode, Long newTableId,
                      String newTableCode, String reason, OffsetDateTime createdAt) {}
}
