package com.example.backend.menu.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds sample Vietnamese/English menu data only in local/dev profiles when the database is empty.
 */
@Component
@Profile({"local", "dev"})
public class LocalMenuDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(LocalMenuDataSeeder.class);
    private final JdbcTemplate jdbc;

    public LocalMenuDataSeeder(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM menu_categories", Integer.class);
        if (count != null && count > 0) {
            return;
        }

        jdbc.update("""
                INSERT INTO menu_categories (id, name, description, sort_order, active) VALUES
                (1, 'Khai vị & Salad', 'Món khai vị nhẹ nhàng và salad tươi', 1, true),
                (2, 'Món chính', 'Các món đặc sản dùng kèm cơm hoặc mì', 2, true),
                (3, 'Món chay', 'Thực đơn thanh đạm từ nguyên liệu thực vật', 3, true),
                (4, 'Đồ uống & Tráng miệng', 'Trà, nước ép và món tráng miệng', 4, true)
                """);

        jdbc.update("""
                INSERT INTO menu_items
                (id, category_id, name_vi, name_en, price, spicy_level, serving_size, vegetarian, allergens_declared, availability, visible, deleted_at)
                VALUES
                (1, 1, 'Salad bơ hạt điều', 'Avocado Cashew Salad', 85000.0000, 0, 2, true, true, 'AVAILABLE', true, null),
                (2, 1, 'Gỏi cuốn tôm thịt', 'Fresh Shrimp Pork Rolls', 75000.0000, 0, 2, false, true, 'AVAILABLE', true, null),
                (3, 2, 'Cơm chiên hải sản', 'Seafood Fried Rice', 145000.0000, 1, 2, false, true, 'AVAILABLE', true, null),
                (4, 2, 'Bò lúc lắc tiêu đen', 'Shaking Beef Black Pepper', 210000.0000, 2, 2, false, true, 'AVAILABLE', true, null),
                (5, 2, 'Cá hồi nướng sốt bơ chanh', 'Grilled Salmon Lemon Butter', 240000.0000, 0, 1, false, true, 'SOLD_OUT', true, null),
                (6, 3, 'Đậu hũ non sốt nấm đông cô', 'Silken Tofu Shiitake Sauce', 95000.0000, 0, 2, true, true, 'AVAILABLE', true, null),
                (7, 3, 'Lẩu nấm chay thảo mộc', 'Herbal Mushroom Hotpot', 185000.0000, 1, 2, true, true, 'AVAILABLE', true, null),
                (8, 3, 'Miến xào rau củ chay', 'Vegetarian Stir-fried Glass Noodles', 90000.0000, 1, 1, true, true, 'AVAILABLE', true, null),
                (9, 4, 'Trà đào cam sả', 'Peach Lemongrass Tea', 45000.0000, 0, 1, true, true, 'AVAILABLE', true, null),
                (10, 4, 'Panna Cotta chanh dây', 'Passion Fruit Panna Cotta', 55000.0000, 0, 1, true, true, 'AVAILABLE', true, null)
                """);

        jdbc.update("""
                INSERT INTO menu_item_allergens (menu_item_id, allergen) VALUES
                (1, 'TREE_NUT'),
                (2, 'SHELLFISH'),
                (2, 'PEANUT'),
                (3, 'SHELLFISH'),
                (3, 'EGG'),
                (4, 'SOY'),
                (5, 'FISH'),
                (5, 'MILK'),
                (6, 'SOY'),
                (8, 'SOY'),
                (8, 'SESAME'),
                (10, 'MILK')
                """);

        log.info("Seeded local sample menu categories and items.");
    }
}
