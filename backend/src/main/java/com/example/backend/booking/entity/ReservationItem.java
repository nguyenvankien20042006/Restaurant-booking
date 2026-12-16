package com.example.backend.booking.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Entity
@Table(name = "reservation_items",
        uniqueConstraints = @UniqueConstraint(columnNames = {"reservation_id", "menu_item_id"}))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ReservationItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reservation_id", nullable = false)
    private Reservation reservation;

    @Column(nullable = false)
    private long menuItemId;

    @Column(nullable = false)
    private String itemName;

    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal unitPrice;

    @Column(nullable = false)
    private int quantity;

    @Column(length = 255)
    private String note;

    @Column(nullable = false, precision = 21, scale = 4)
    private BigDecimal lineTotal;

    public ReservationItem(Reservation reservation, long menuItemId, String itemName,
                           BigDecimal unitPrice, int quantity, String note) {
        this.reservation = reservation;
        this.menuItemId = menuItemId;
        this.itemName = itemName;
        this.unitPrice = unitPrice;
        updateQuantityAndNote(quantity, note);
    }

    public void updateQuantityAndNote(int quantity, String note) {
        this.quantity = quantity;
        this.note = note;
        this.lineTotal = unitPrice.multiply(BigDecimal.valueOf(quantity));
    }
}
