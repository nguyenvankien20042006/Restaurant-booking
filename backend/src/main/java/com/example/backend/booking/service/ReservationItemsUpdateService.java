package com.example.backend.booking.service;

import com.example.backend.booking.dto.ReservationItemsUpdateRequest;
import com.example.backend.booking.dto.ReservationResponse;
import com.example.backend.booking.entity.ReservationItem;
import com.example.backend.booking.entity.ReservationLog;
import com.example.backend.booking.entity.ReservationStatus;
import com.example.backend.booking.repository.ReservationItemRepository;
import com.example.backend.booking.repository.ReservationLogRepository;
import com.example.backend.booking.repository.ReservationRepository;
import com.example.backend.common.exception.BusinessRuleException;
import com.example.backend.common.exception.ConflictException;
import com.example.backend.common.exception.ResourceNotFoundException;
import com.example.backend.floor.service.FloorService;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Profile("!health")
public class ReservationItemsUpdateService {

    private static final int EDIT_DEADLINE_MINUTES = 120;

    private final ReservationRepository orders;
    private final ReservationItemRepository items;
    private final ReservationLogRepository logs;
    private final ReservationPricingService pricing;
    private final BookingTimePolicy timePolicy;
    private final FloorService floor;

    public ReservationItemsUpdateService(ReservationRepository orders, ReservationItemRepository items,
                                         ReservationLogRepository logs, ReservationPricingService pricing,
                                         BookingTimePolicy timePolicy, FloorService floor) {
        this.orders = orders;
        this.items = items;
        this.logs = logs;
        this.pricing = pricing;
        this.timePolicy = timePolicy;
        this.floor = floor;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ReservationResponse update(long customerId, long id, ReservationItemsUpdateRequest request) {
        var order = orders.findByIdAndCustomerId(id, customerId)
                .orElseThrow(() -> new ResourceNotFoundException("RESERVATION_NOT_FOUND", "Reservation not found"));
        if (order.getStatus() != ReservationStatus.PENDING && order.getStatus() != ReservationStatus.CONFIRMED) {
            throw new ConflictException("INVALID_STATUS_TRANSITION", "Items can only be edited for pending or confirmed reservations");
        }
        var now = timePolicy.now();
        if (now.isAfter(order.getStartTime().minusMinutes(EDIT_DEADLINE_MINUTES))) {
            throw new BusinessRuleException("ITEMS_EDIT_DEADLINE_PASSED", "Items must be edited at least 120 minutes before the reservation");
        }

        var existing = items.findAllByReservationId(id).stream()
                .collect(Collectors.toMap(ReservationItem::getMenuItemId, Function.identity()));
        var quote = pricing.quote(request.items(), request.expectedTotal(), existing);
        List<ReservationItem> added = new ArrayList<>();
        for (var line : quote.items()) {
            ReservationItem retained = existing.remove(line.id());
            if (retained == null) {
                added.add(new ReservationItem(order, line.id(), line.name(), line.unitPrice(), line.quantity(), line.note()));
            } else {
                retained.updateQuantityAndNote(line.quantity(), line.note());
            }
        }

        items.deleteAll(existing.values());
        items.saveAll(added);
        var savedAt = now.truncatedTo(ChronoUnit.MICROS);
        order.updateEstimatedTotal(quote.total(), savedAt);
        logs.save(ReservationLog.itemsUpdated(order, savedAt));

        var table = floor.findTableReferences(List.of(order.getTableId())).get(0);
        return ReservationResponse.from(order, table, items.findAllByReservationIdOrderById(id));
    }
}
