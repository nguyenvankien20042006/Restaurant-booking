package com.example.backend.booking.repository;

import com.example.backend.booking.entity.ReservationItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ReservationItemRepository extends JpaRepository<ReservationItem, Long> {

    List<ReservationItem> findAllByReservationId(long reservationId);
    List<ReservationItem> findAllByReservationIdOrderById(long reservationId);

    boolean existsByMenuItemId(long menuItemId);
}
