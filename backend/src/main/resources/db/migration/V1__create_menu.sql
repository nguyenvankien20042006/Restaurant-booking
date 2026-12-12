CREATE TABLE menu_categories (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    description VARCHAR(1000),
    sort_order INT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (id),
    CONSTRAINT uk_menu_category_name UNIQUE (name)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE menu_items (
    id BIGINT NOT NULL AUTO_INCREMENT,
    category_id BIGINT NOT NULL,
    name_vi VARCHAR(255) NOT NULL,
    name_en VARCHAR(255),
    price DECIMAL(19, 4) NOT NULL,
    image_url VARCHAR(500),
    spicy_level INT NOT NULL DEFAULT 0,
    serving_size INT NOT NULL DEFAULT 1,
    vegetarian BOOLEAN NOT NULL DEFAULT FALSE,
    allergens_declared BOOLEAN NOT NULL DEFAULT FALSE,
    availability VARCHAR(16) COLLATE utf8mb4_0900_as_cs NOT NULL DEFAULT 'AVAILABLE',
    visible BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at DATETIME(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_menu_item_category_name UNIQUE (category_id, name_vi),
    CONSTRAINT fk_menu_item_category FOREIGN KEY (category_id) REFERENCES menu_categories (id),
    CONSTRAINT ck_menu_item_price CHECK (price > 0),
    CONSTRAINT ck_menu_item_image_url CHECK (image_url IS NULL OR image_url LIKE 'https://_%'),
    CONSTRAINT ck_menu_item_spice CHECK (spicy_level BETWEEN 0 AND 3),
    CONSTRAINT ck_menu_item_serving CHECK (serving_size BETWEEN 1 AND 20),
    CONSTRAINT ck_menu_item_availability CHECK (availability IN ('AVAILABLE', 'SOLD_OUT'))
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE menu_item_allergens (
    menu_item_id BIGINT NOT NULL,
    allergen VARCHAR(24) COLLATE utf8mb4_0900_as_cs NOT NULL,
    PRIMARY KEY (menu_item_id, allergen),
    CONSTRAINT fk_menu_allergen_item FOREIGN KEY (menu_item_id) REFERENCES menu_items (id) ON DELETE CASCADE,
    CONSTRAINT ck_menu_allergen_code CHECK (
        allergen IN ('GLUTEN', 'PEANUT', 'TREE_NUT', 'SHELLFISH', 'FISH', 'EGG', 'MILK', 'SOY', 'SESAME')
    )
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;
