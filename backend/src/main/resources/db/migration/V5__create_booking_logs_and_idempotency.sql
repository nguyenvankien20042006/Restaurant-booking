CREATE TABLE reservation_logs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    reservation_id BIGINT NOT NULL,
    actor_id BIGINT,
    actor_role VARCHAR(16) NOT NULL,
    action VARCHAR(32) NOT NULL,
    old_status VARCHAR(16),
    new_status VARCHAR(16) NOT NULL,
    previous_table_id BIGINT,
    new_table_id BIGINT,
    reason VARCHAR(255),
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_reservation_log_reservation FOREIGN KEY (reservation_id) REFERENCES reservations (id),
    CONSTRAINT fk_reservation_log_actor FOREIGN KEY (actor_id) REFERENCES users (id),
    CONSTRAINT fk_reservation_log_previous_table FOREIGN KEY (previous_table_id) REFERENCES dining_tables (id),
    CONSTRAINT fk_reservation_log_new_table FOREIGN KEY (new_table_id) REFERENCES dining_tables (id),
    INDEX ix_reservation_log_history (reservation_id, created_at, id)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE idempotency_keys (
    id BIGINT NOT NULL AUTO_INCREMENT,
    caller_id BIGINT NOT NULL,
    endpoint VARCHAR(100) COLLATE utf8mb4_0900_as_cs NOT NULL,
    request_key VARCHAR(36) COLLATE utf8mb4_0900_as_cs NOT NULL,
    payload_hash VARCHAR(64) COLLATE utf8mb4_0900_as_cs NOT NULL,
    response_body LONGTEXT NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_idempotency_caller FOREIGN KEY (caller_id) REFERENCES users (id),
    CONSTRAINT uk_idempotency_scope UNIQUE (caller_id, endpoint, request_key)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;
