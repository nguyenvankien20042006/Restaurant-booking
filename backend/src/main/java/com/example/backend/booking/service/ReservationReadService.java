package com.example.backend.booking.service;

import com.example.backend.booking.dto.ReservationResponse;
import com.example.backend.booking.dto.ReservationResponse.CustomerPage;
import com.example.backend.booking.dto.ReservationResponse.Summary;
import com.example.backend.booking.entity.Reservation;
import com.example.backend.booking.entity.ReservationStatus;
import com.example.backend.booking.repository.ReservationItemRepository;
import com.example.backend.booking.repository.ReservationRepository;
import com.example.backend.common.exception.ResourceNotFoundException;
import com.example.backend.common.exception.ValidationException;
import com.example.backend.floor.dto.FloorResponses.TableReference;
import com.example.backend.floor.service.FloorService;
import org.springframework.context.annotation.Profile;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Profile("!health")
@Transactional(readOnly = true)
public class ReservationReadService {

    private static final int PAGE_SIZE = 20;
    private static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "createdAt", "id");

    private final ReservationRepository orders;
    private final ReservationItemRepository items;
    private final FloorService floor;

    public ReservationReadService(ReservationRepository orders, ReservationItemRepository items, FloorService floor) {
        this.orders = orders;
        this.items = items;
        this.floor = floor;
    }

    public CustomerPage list(long customerId, ReservationStatus status, int page) {
        if (page < 0 || page > Integer.MAX_VALUE / PAGE_SIZE) {
            throw new ValidationException("Invalid page", Map.of("page", "Invalid page number"));
        }
        var result = orders.findCustomerOrders(customerId, status, PageRequest.of(page, PAGE_SIZE, NEWEST_FIRST));
        return new CustomerPage(summaries(result.getContent()), page, PAGE_SIZE,
                result.getTotalElements(), result.getTotalPages());
    }

    public List<Summary> upcoming(long customerId, LocalDateTime now) {
        return summaries(orders.findByCustomerIdAndStatusInAndStartTimeGreaterThanOrderByStartTimeAsc(
                customerId, List.of(ReservationStatus.PENDING, ReservationStatus.CONFIRMED), now));
    }

    private List<Summary> summaries(List<Reservation> reservations) {
        var tableIds = reservations.stream().map(Reservation::getTableId).distinct().toList();
        var tables = floor.findTableReferences(tableIds).stream()
                .collect(Collectors.toMap(TableReference::id, Function.identity()));
        return reservations.stream()
                .map(order -> Summary.from(order, tables.get(order.getTableId()))).toList();
    }

    public ReservationResponse detail(long viewerId, boolean staff, String rawCode) {
        String code = rawCode.toUpperCase(Locale.ROOT);
        Reservation order = (staff ? orders.findByCode(code) : orders.findByCodeAndCustomerId(code, viewerId))
                .orElseThrow(() -> new ResourceNotFoundException("RESERVATION_NOT_FOUND", "Reservation not found"));
        return response(order);
    }

    public ReservationResponse response(Reservation order) {
        TableReference table = floor.findTableReferences(List.of(order.getTableId())).get(0);
        return ReservationResponse.from(order, table, items.findAllByReservationIdOrderById(order.getId()));
    }
}
