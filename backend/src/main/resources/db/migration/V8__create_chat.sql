CREATE TABLE chat_sessions (
    id VARCHAR(36) PRIMARY KEY,
    owner_key VARCHAR(64) NOT NULL,
    state_json LONGTEXT NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    INDEX ix_chat_session_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_as_cs;

CREATE TABLE chat_drafts (
    id VARCHAR(36) PRIMARY KEY,
    customer_id BIGINT NOT NULL,
    proposal LONGTEXT,
    expires_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_draft_customer FOREIGN KEY (customer_id) REFERENCES users (id),
    INDEX ix_chat_draft_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_as_cs;
