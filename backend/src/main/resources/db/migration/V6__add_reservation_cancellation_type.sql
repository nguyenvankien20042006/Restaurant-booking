ALTER TABLE reservations
    ADD COLUMN cancellation_type VARCHAR(24) COLLATE utf8mb4_0900_as_cs NULL,
    ADD CONSTRAINT ck_reservation_cancellation_type
        CHECK (cancellation_type IS NULL OR cancellation_type IN ('REJECTED', 'STAFF_CANCELLED', 'CUSTOMER_CANCELLED'));
