package com.example.backend.booking.service;

import com.example.backend.booking.dto.FloorMapResponse;
import com.example.backend.booking.dto.FloorMapResponse.Slot;
import com.example.backend.booking.dto.FloorMapResponse.Status;
import com.example.backend.booking.dto.FloorMapResponse.Table;
import com.example.backend.booking.dto.ReservationResponse;
import com.example.backend.booking.entity.Reservation;
import com.example.backend.booking.entity.ReservationStatus;
import com.example.backend.booking.repository.ReservationRepository;
import com.example.backend.common.exception.ValidationException;
import com.example.backend.floor.dto.FloorResponses.TableReference;
import com.example.backend.floor.service.FloorService;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@Profile("!health")
@Transactional(readOnly = true)
public class FloorMapService {

    private static final int BOOKED_LEAD_MINUTES = 60;
    private static final int NEXT_CONFIRMED_WARNING_MINUTES = 30;
    private static final Set<ReservationStatus> UNSEATED = Set.of(ReservationStatus.PENDING, ReservationStatus.CONFIRMED);

    private final ReservationRepository reservations;
    private final FloorService floor;
    private final BookingTimePolicy times;

    public FloorMapService(ReservationRepository reservations, FloorService floor, BookingTimePolicy times) {
        this.reservations = reservations;
        this.floor = floor;
        this.times = times;
    }

    public FloorMapResponse map(LocalDate date, LocalTime time, Long areaId) {
        LocalDateTime now = times.now();
        LocalDate day = date == null ? now.toLocalDate() : date;
        if (day.getYear() < 1000 || day.getYear() > 9999) {
            throw new ValidationException("Invalid date", Map.of("date", "Use a date in years 1000–9999"));
        }
        LocalDateTime at = day.atTime(time == null ? now.toLocalTime() : time);
        var tables = floor.findFloorMapTables(areaId);
        if (tables.isEmpty()) return new FloorMapResponse(ReservationResponse.atRestaurant(at), List.of());
        var byTable = reservations.findFloorMapOrders(tables.stream().map(TableReference::id).toList(),
                        ReservationStatus.CHECKED_IN, UNSEATED, times.expirationCutoff(at),
                        day.plusDays(1).atStartOfDay()).stream()
                .collect(Collectors.groupingBy(Reservation::getTableId));
        var rows = tables.stream().map(table -> state(table, byTable.getOrDefault(table.id(), List.of()), at)).toList();
        return new FloorMapResponse(ReservationResponse.atRestaurant(at), rows);
    }

    private Table state(TableReference table, List<Reservation> orders, LocalDateTime at) {
        Reservation serving = null;
        Reservation booked = null;
        Reservation next = null;
        Reservation nextConfirmed = null;
        for (Reservation order : orders) {
            if (order.getStatus() == ReservationStatus.CHECKED_IN) {
                if (serving == null && (order.getCheckedInAt() == null || !order.getCheckedInAt().isAfter(at))) {
                    serving = order;
                }
                continue;
            }
            LocalDateTime start = order.getStartTime();
            if (booked == null && !at.isBefore(start.minusMinutes(BOOKED_LEAD_MINUTES))
                    && at.isBefore(times.latestCheckIn(start))) {
                booked = order;
            }
            if (start.isAfter(at)) {
                if (next == null) next = order;
                if (nextConfirmed == null && order.getStatus() == ReservationStatus.CONFIRMED) nextConfirmed = order;
            }
        }
        if (!table.bookable()) return result(table, Status.INACTIVE, null, next, null);
        if (serving != null) {
            Reservation warning = nextConfirmed != null
                    && !nextConfirmed.getStartTime().isAfter(at.plusMinutes(NEXT_CONFIRMED_WARNING_MINUTES))
                    ? nextConfirmed : null;
            return result(table, Status.IN_SERVICE, serving, next, warning);
        }
        if (booked != null) {
            if (booked == next) {
                Reservation current = booked;
                next = orders.stream().filter(order -> order != current && order.getStatus().isUnseated()
                        && order.getStartTime().isAfter(at)).findFirst().orElse(null);
            }
            return result(table, Status.BOOKED, booked, next, null);
        }
        return result(table, Status.FREE, null, next, null);
    }

    private static Table result(TableReference table, Status status, Reservation current, Reservation next,
                                Reservation warning) {
        return new Table(table.id(), table.code(), table.areaId(), table.areaName(), table.capacity(), status,
                slot(current), slot(next), slot(warning));
    }

    private static Slot slot(Reservation order) {
        if (order == null) return null;
        return new Slot(order.getId(), order.getCode(), order.getStatus(), ReservationResponse.atRestaurant(order.getStartTime()),
                ReservationResponse.atRestaurant(order.getEndTime()), order.getPartySize());
    }
}
