package com.example.backend.booking.entity;

public enum ReservationStatus {
    PENDING,
    CONFIRMED,
    CHECKED_IN,
    COMPLETED,
    CANCELLED,
    NO_SHOW;

    public boolean isUnseated() {
        return this == PENDING || this == CONFIRMED;
    }

    public boolean blocksTable() {
        return isUnseated() || this == CHECKED_IN;
    }
}
