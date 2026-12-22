package com.example.backend.common.seed;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

/**
 * Seeds representative Nhà hàng Mộc demo data for local/docker visual review when enabled.
 */
@Component
@Order(200)
@Profile("!health")
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true", matchIfMissing = true)
public class SampleDataSeeder implements ApplicationRunner {

    private static final ZoneId RESTAURANT_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final String DEMO_PASSWORD = "Moc@123456";

    private final JdbcTemplate jdbc;
    private final TransactionTemplate transactions;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

    public SampleDataSeeder(JdbcTemplate jdbc, TransactionTemplate transactions,
                            PasswordEncoder passwordEncoder, Clock clock) {
        this.jdbc = jdbc;
        this.transactions = transactions;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
    }

    @Override
    public void run(ApplicationArguments args) {
        transactions.executeWithoutResult(status -> seed());
    }

    private void seed() {
        LocalDateTime now = LocalDateTime.ofInstant(clock.instant(), RESTAURANT_ZONE);
        long adminId = ensureUser("admin@nhahangmoc.vn", "Quản lý Nhà hàng Mộc", "0901000001", "ADMIN", now);
        long staffId = ensureUser("letan@nhahangmoc.vn", "Lễ tân Minh Thư", "0902000002", "RECEPTIONIST", now);
        long minhAnhId = ensureUser("khachhang@nhahangmoc.vn", "Nguyễn Minh Anh", "0912345678", "CUSTOMER", now);
        long hoangNamId = ensureUser("hoangnam@nhahangmoc.vn", "Lê Hoàng Nam", "0908765432", "CUSTOMER", now);
        long lanHuongId = ensureUser("lanhuong@nhahangmoc.vn", "Phạm Lan Hương", "0933445566", "CUSTOMER", now);

        seedMenuIfEmpty();
        seedFloorIfEmpty();
        seedReservationsIfEmpty(now, adminId, staffId, minhAnhId, hoangNamId, lanHuongId);
    }

    private long ensureUser(String email, String fullName, String phone, String role, LocalDateTime now) {
        List<Long> existing = jdbc.query("SELECT id FROM users WHERE email = ?", (rs, i) -> rs.getLong(1), email);
        if (!existing.isEmpty()) {
            return existing.get(0);
        }
        String hash = passwordEncoder.encode(DEMO_PASSWORD);
        Timestamp ts = Timestamp.valueOf(now);
        return insertAndReturnKey(
                "INSERT INTO users (email, password_hash, full_name, phone, preferred_language, role, status, created_at, updated_at) "
                        + "VALUES (?, ?, ?, ?, 'vi', ?, 'ACTIVE', ?, ?)",
                ps -> {
                    ps.setString(1, email);
                    ps.setString(2, hash);
                    ps.setString(3, fullName);
                    ps.setString(4, phone);
                    ps.setString(5, role);
                    ps.setTimestamp(6, ts);
                    ps.setTimestamp(7, ts);
                });
    }

    private void seedMenuIfEmpty() {
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM menu_categories", Integer.class);
        if (count != null && count > 0) {
            return;
        }
        long mainCat = insertCategory("Món chính", "Các món cơm, phở và món mặn", 1);
        long appetizerCat = insertCategory("Khai vị", "Gỏi cuốn và món nhẹ", 2);
        long drinkCat = insertCategory("Đồ uống", "Trà, nước ép và cà phê", 3);
        long dessertCat = insertCategory("Tráng miệng", "Bánh flan và chè", 4);

        insertItem(mainCat, "Cơm gà Hội An", "Hoi An Chicken Rice", new BigDecimal("85000.0000"),
                0, 1, false, true, "AVAILABLE", true, List.of());
        insertItem(drinkCat, "Trà đào cam sả", "Peach Lemongrass Tea", new BigDecimal("35000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of());
        insertItem(mainCat, "Phở bò tái nạm", "Rare & Flank Beef Pho", new BigDecimal("95000.0000"),
                0, 1, false, true, "AVAILABLE", true, List.of());
        insertItem(appetizerCat, "Gỏi cuốn tôm thịt", "Shrimp & Pork Spring Rolls", new BigDecimal("65000.0000"),
                0, 1, false, true, "AVAILABLE", true, List.of("SHELLFISH", "PEANUT"));
        insertItem(mainCat, "Cá kho tộ", "Caramelized Claypot Fish", new BigDecimal("135000.0000"),
                1, 1, false, true, "SOLD_OUT", true, List.of("FISH"));
        insertItem(mainCat, "Đậu hũ sốt nấm chay", "Braised Tofu & Mushrooms", new BigDecimal("75000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of());
        insertItem(dessertCat, "Bánh flan cà phê", "Vietnamese Coffee Flan", new BigDecimal("42000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of("MILK"));
        insertItem(mainCat, "Lẩu gà lá é", "Chicken & Basil Hotpot", new BigDecimal("260000.0000"),
                1, 3, false, true, "AVAILABLE", false, List.of());
    }

    private long insertCategory(String name, String description, int sortOrder) {
        return insertAndReturnKey(
                "INSERT INTO menu_categories (name, description, sort_order, active) VALUES (?, ?, ?, TRUE)",
                ps -> {
                    ps.setString(1, name);
                    ps.setString(2, description);
                    ps.setInt(3, sortOrder);
                });
    }

    private void insertItem(long categoryId, String nameVi, String nameEn, BigDecimal price,
                            int spicyLevel, int servingSize, boolean vegetarian, boolean allergensDeclared,
                            String availability, boolean visible, List<String> allergens) {
        long itemId = insertAndReturnKey(
                "INSERT INTO menu_items (category_id, name_vi, name_en, price, image_url, spicy_level, serving_size, "
                        + "vegetarian, allergens_declared, availability, visible, deleted_at) "
                        + "VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, NULL)",
                ps -> {
                    ps.setLong(1, categoryId);
                    ps.setString(2, nameVi);
                    ps.setString(3, nameEn);
                    ps.setBigDecimal(4, price);
                    ps.setInt(5, spicyLevel);
                    ps.setInt(6, servingSize);
                    ps.setBoolean(7, vegetarian);
                    ps.setBoolean(8, allergensDeclared);
                    ps.setString(9, availability);
                    ps.setBoolean(10, visible);
                });
        for (String allergen : allergens) {
            jdbc.update("INSERT INTO menu_item_allergens (menu_item_id, allergen) VALUES (?, ?)", itemId, allergen);
        }
    }

    private void seedFloorIfEmpty() {
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM areas", Integer.class);
        if (count != null && count > 0) {
            return;
        }
        long gardenId = insertArea("Sân vườn", "Không gian mở nhiều cây xanh", 1);
        long indoorId = insertArea("Trong nhà", "Máy lạnh yên tĩnh", 2);
        long vipId = insertArea("Phòng VIP", "Phòng riêng tiếp khách", 3);

        insertTable(gardenId, "SV-02", 4, "Gần giàn hoa giấy", "ACTIVE");
        insertTable(gardenId, "SV-04", 6, "Góc thoáng", "ACTIVE");
        insertTable(gardenId, "SV-05", 4, "Đang bảo trì đèn", "INACTIVE");
        insertTable(indoorId, "TN-01", 2, "Cạnh cửa sổ", "ACTIVE");
        insertTable(indoorId, "TN-03", 4, "Máy lạnh", "ACTIVE");
        insertTable(vipId, "VIP-01", 6, "Có màn chiếu", "ACTIVE");
    }

    private long insertArea(String name, String description, int sortOrder) {
        return insertAndReturnKey(
                "INSERT INTO areas (name, description, sort_order, active, deleted_at) VALUES (?, ?, ?, TRUE, NULL)",
                ps -> {
                    ps.setString(1, name);
                    ps.setString(2, description);
                    ps.setInt(3, sortOrder);
                });
    }

    private void insertTable(long areaId, String code, int capacity, String note, String status) {
        jdbc.update("INSERT INTO dining_tables (area_id, code, capacity, note, status, deleted_at) VALUES (?, ?, ?, ?, ?, NULL)",
                areaId, code, capacity, note, status);
    }

    private void seedReservationsIfEmpty(LocalDateTime now, long adminId, long staffId,
                                         long minhAnhId, long hoangNamId, long lanHuongId) {
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM reservations", Integer.class);
        if (count != null && count > 0) {
            return;
        }
        Map<String, Long> tables = Map.of(
                "SV-02", findTableId("SV-02"),
                "TN-03", findTableId("TN-03"),
                "TN-01", findTableId("TN-01"),
                "VIP-01", findTableId("VIP-01")
        );
        LocalDate today = now.toLocalDate();
        LocalDate tomorrow = today.plusDays(1);

        long rb1 = insertReservation("RB-001", minhAnhId, tables.get("SV-02"),
                tomorrow.atTime(19, 0), tomorrow.atTime(21, 0), 4,
                "Nguyễn Minh Anh", "0912345678", "Bàn gần giàn hoa giấy",
                new BigDecimal("205000.0000"), "PENDING", now, null, null);
        insertLog(rb1, minhAnhId, "CUSTOMER", "CREATE", null, "PENDING", tables.get("SV-02"), now);
        insertReservationItem(rb1, "Cơm gà Hội An", new BigDecimal("85000.0000"), 2, "Ít hành");
        insertReservationItem(rb1, "Trà đào cam sả", new BigDecimal("35000.0000"), 1, "Ít đá");

        long rb2 = insertReservation("RB-002", minhAnhId, tables.get("TN-03"),
                tomorrow.atTime(20, 30), tomorrow.atTime(22, 30), 2,
                "Nguyễn Minh Anh", "0912345678", null,
                BigDecimal.ZERO, "CONFIRMED", now, now, null);
        insertLog(rb2, minhAnhId, "CUSTOMER", "CREATE", null, "PENDING", tables.get("TN-03"), now.minusMinutes(15));
        insertLog(rb2, staffId, "RECEPTIONIST", "CONFIRM", "PENDING", "CONFIRMED", tables.get("TN-03"), now);

        long rb3 = insertReservation("RB-003", hoangNamId, tables.get("TN-01"),
                today.atTime(19, 30), today.atTime(21, 30), 2,
                "Lê Hoàng Nam", "0908765432", "Khách thích ngồi cạnh cửa sổ",
                BigDecimal.ZERO, "CONFIRMED", now, now, null);
        insertLog(rb3, hoangNamId, "CUSTOMER", "CREATE", null, "PENDING", tables.get("TN-01"), now.minusMinutes(30));
        insertLog(rb3, staffId, "RECEPTIONIST", "CONFIRM", "PENDING", "CONFIRMED", tables.get("TN-01"), now);

        long rb4 = insertReservation("RB-004", lanHuongId, tables.get("VIP-01"),
                today.atTime(18, 0), today.atTime(20, 0), 6,
                "Phạm Lan Hương", "0933445566", "Cần máy chiếu",
                BigDecimal.ZERO, "CHECKED_IN", now, now.minusMinutes(20), now);
        insertLog(rb4, lanHuongId, "CUSTOMER", "CREATE", null, "PENDING", tables.get("VIP-01"), now.minusHours(1));
        insertLog(rb4, adminId, "ADMIN", "CONFIRM", "PENDING", "CONFIRMED", tables.get("VIP-01"), now.minusMinutes(20));
        insertLog(rb4, staffId, "RECEPTIONIST", "CHECK_IN", "CONFIRMED", "CHECKED_IN", tables.get("VIP-01"), now);
    }

    private long findTableId(String code) {
        return jdbc.queryForObject("SELECT id FROM dining_tables WHERE code = ?", Long.class, code);
    }

    private long insertReservation(String code, long customerId, long tableId,
                                   LocalDateTime startTime, LocalDateTime endTime, int partySize,
                                   String contactName, String contactPhone, String note,
                                   BigDecimal estimatedTotal, String status, LocalDateTime createdAt,
                                   LocalDateTime confirmedAt, LocalDateTime checkedInAt) {
        Timestamp createdTs = Timestamp.valueOf(createdAt);
        Timestamp confirmedTs = confirmedAt == null ? null : Timestamp.valueOf(confirmedAt);
        Timestamp checkedInTs = checkedInAt == null ? null : Timestamp.valueOf(checkedInAt);
        return insertAndReturnKey(
                "INSERT INTO reservations (code, customer_id, table_id, start_time, end_time, party_size, "
                        + "contact_name, contact_phone, note, source, estimated_total, status, created_at, updated_at, "
                        + "confirmed_at, checked_in_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'WEB', ?, ?, ?, ?, ?, ?)",
                ps -> {
                    ps.setString(1, code);
                    ps.setLong(2, customerId);
                    ps.setLong(3, tableId);
                    ps.setTimestamp(4, Timestamp.valueOf(startTime));
                    ps.setTimestamp(5, Timestamp.valueOf(endTime));
                    ps.setInt(6, partySize);
                    ps.setString(7, contactName);
                    ps.setString(8, contactPhone);
                    ps.setString(9, note);
                    ps.setBigDecimal(10, estimatedTotal);
                    ps.setString(11, status);
                    ps.setTimestamp(12, createdTs);
                    ps.setTimestamp(13, createdTs);
                    ps.setTimestamp(14, confirmedTs);
                    ps.setTimestamp(15, checkedInTs);
                });
    }

    private void insertReservationItem(long reservationId, String menuNameVi, BigDecimal unitPrice,
                                       int quantity, String note) {
        Long menuItemId = jdbc.queryForObject("SELECT id FROM menu_items WHERE name_vi = ?", Long.class, menuNameVi);
        if (menuItemId == null) return;
        BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(quantity));
        jdbc.update(
                "INSERT INTO reservation_items (reservation_id, menu_item_id, item_name, unit_price, quantity, note, line_total) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?)",
                reservationId, menuItemId, menuNameVi, unitPrice, quantity, note, lineTotal);
    }

    private void insertLog(long reservationId, long actorId, String actorRole, String action,
                           String oldStatus, String newStatus, long tableId, LocalDateTime createdAt) {
        jdbc.update(
                "INSERT INTO reservation_logs (reservation_id, actor_id, actor_role, action, old_status, new_status, "
                        + "previous_table_id, new_table_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                reservationId, actorId, actorRole, action, oldStatus, newStatus,
                oldStatus == null ? null : tableId, tableId, Timestamp.valueOf(createdAt));
    }

    @FunctionalInterface
    private interface PreparedStatementSetter {
        void apply(PreparedStatement ps) throws java.sql.SQLException;
    }

    private long insertAndReturnKey(String sql, PreparedStatementSetter setter) {
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            setter.apply(ps);
            return ps;
        }, keyHolder);
        Number key = keyHolder.getKey();
        if (key == null) {
            throw new IllegalStateException("Failed to obtain generated key");
        }
        return key.longValue();
    }
}
