package com.example.backend.booking.repository;

import com.example.backend.booking.entity.ReservationItem;
import org.springframework.data.jpa.repository.JpaRepository;

import org.springframework.data.jpa.repository.Query;
import java.util.List;

public interface ReservationItemRepository extends JpaRepository<ReservationItem, Long> {

    List<ReservationItem> findAllByReservationId(long reservationId);
    List<ReservationItem> findAllByReservationIdOrderById(long reservationId);

    interface Sales {
        long getDishId();
        long getUnits();
    }

    // CHECKED_IN is the seated state in this schema.
    @Query(value = """
            select i.menu_item_id as dishId, sum(i.quantity) as units
            from reservation_items i join reservations r on r.id = i.reservation_id
            where r.status in ('CONFIRMED','CHECKED_IN','SEATED','COMPLETED')
            group by i.menu_item_id
            """, nativeQuery = true)
    List<Sales> sales();

    boolean existsByMenuItemId(long menuItemId);
}
