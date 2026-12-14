package com.example.backend.booking.service;

import com.example.backend.booking.repository.ReservationItemRepository;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
@Profile("!health")
@Transactional(readOnly = true)
public class ReservationItemService {

    private final ReservationItemRepository repository;

    public ReservationItemService(ReservationItemRepository repository) {
        this.repository = repository;
    }

    public BigDecimal calculateSubtotal(long reservationId) {
        return repository.findAllByReservationId(reservationId).stream()
                .map(item -> item.getUnitPrice().multiply(BigDecimal.valueOf(item.getQuantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    public boolean referencesMenuItem(long menuItemId) {
        return repository.existsByMenuItemId(menuItemId);
    }
}
