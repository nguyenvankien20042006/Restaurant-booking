CREATE TABLE users (
    id BIGINT NOT NULL AUTO_INCREMENT,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(60) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(10) NOT NULL,
    preferred_language VARCHAR(2) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'vi',
    role VARCHAR(16) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'CUSTOMER',
    status VARCHAR(16) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_users_email UNIQUE (email),
    CONSTRAINT ck_users_language CHECK (preferred_language IN ('vi', 'en')),
    CONSTRAINT ck_users_role CHECK (role IN ('CUSTOMER', 'RECEPTIONIST', 'ADMIN')),
    CONSTRAINT ck_users_status CHECK (status IN ('ACTIVE', 'LOCKED')),
    INDEX ix_users_role_status (role, status)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

-- V2 could contain imported reservations without an account table. Preserve their IDs
-- using locked accounts with no real email, phone or usable password.
INSERT INTO users (id, email, password_hash, full_name, phone, status)
SELECT DISTINCT customer_id, CONCAT('reservation-', customer_id, '@legacy.invalid'),
       '!', 'Legacy reservation owner', '', 'LOCKED'
FROM reservations;

ALTER TABLE reservations
    ADD CONSTRAINT fk_reservation_customer FOREIGN KEY (customer_id) REFERENCES users (id);
