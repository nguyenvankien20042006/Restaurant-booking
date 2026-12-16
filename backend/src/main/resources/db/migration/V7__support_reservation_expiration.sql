ALTER TABLE reservations
    DROP CHECK ck_reservation_cancellation_type,
    ADD CONSTRAINT ck_reservation_cancellation_type
        CHECK (cancellation_type IS NULL OR cancellation_type IN
            ('REJECTED', 'STAFF_CANCELLED', 'CUSTOMER_CANCELLED', 'SYSTEM_EXPIRED')),
    ADD INDEX ix_reservation_expiration (status, start_time, id);
