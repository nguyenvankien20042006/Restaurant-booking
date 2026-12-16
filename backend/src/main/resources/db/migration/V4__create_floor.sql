CREATE TABLE areas (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(500),
    sort_order INT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at DATETIME(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_floor_area_name UNIQUE (name)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE dining_tables (
    id BIGINT NOT NULL AUTO_INCREMENT,
    area_id BIGINT NOT NULL,
    code VARCHAR(20) COLLATE utf8mb4_0900_as_cs NOT NULL,
    capacity INT NOT NULL,
    position_x INT,
    position_y INT,
    note VARCHAR(255),
    status VARCHAR(16) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'ACTIVE',
    deleted_at DATETIME(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_floor_table_code UNIQUE (code),
    CONSTRAINT fk_dining_table_area FOREIGN KEY (area_id) REFERENCES areas (id),
    CONSTRAINT ck_dining_table_code CHECK (REGEXP_LIKE(code, '^[A-Z0-9-]{2,20}$', 'c')),
    CONSTRAINT ck_dining_table_capacity CHECK (capacity BETWEEN 1 AND 20),
    CONSTRAINT ck_dining_table_status CHECK (status IN ('ACTIVE', 'INACTIVE')),
    INDEX ix_dining_table_area_status_capacity (area_id, status, deleted_at, capacity)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

-- V2 and V3 allowed reservations to refer to table IDs without a floor catalog.
-- Keep those IDs in an archived area so imported references never become bookable.
INSERT INTO areas (name, active, deleted_at)
SELECT 'Legacy reservation tables', FALSE, CURRENT_TIMESTAMP(6)
WHERE EXISTS (SELECT 1 FROM reservations);

INSERT INTO dining_tables (id, area_id, code, capacity, status, deleted_at)
SELECT r.table_id, a.id, CONCAT('L', r.table_id), MAX(r.party_size), 'INACTIVE', CURRENT_TIMESTAMP(6)
FROM reservations r
JOIN areas a ON a.name = 'Legacy reservation tables'
GROUP BY r.table_id, a.id;

ALTER TABLE reservations
    ADD CONSTRAINT fk_reservation_table FOREIGN KEY (table_id) REFERENCES dining_tables (id);
