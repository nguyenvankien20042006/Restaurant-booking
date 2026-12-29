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

        seedMenu();
        seedFloorIfEmpty();
        seedReservationsIfEmpty(now, adminId, staffId, minhAnhId, hoangNamId, lanHuongId);
        seedHistoricalSalesIfMissing(now, adminId, staffId, minhAnhId, hoangNamId, lanHuongId);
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

    void seedMenu() {
        long mainCat = ensureCategory("Món chính", "Các món cơm, phở và món mặn", 1);
        long appetizerCat = ensureCategory("Khai vị", "Gỏi cuốn và món nhẹ", 2);
        long drinkCat = ensureCategory("Đồ uống", "Trà, nước ép và cà phê", 3);
        long dessertCat = ensureCategory("Tráng miệng", "Bánh flan và chè", 4);

        // Original 8 Stitch demo items (kept intact for UI/audit consistency).
        ensureItem(mainCat, "Cơm gà Hội An", "Hoi An Chicken Rice", new BigDecimal("85000.0000"),
                0, 1, false, true, "AVAILABLE", true, List.of(),
                "Cơm thơm tơi hạt cùng thịt gà xé mềm, vị dịu dễ ăn cho cả nhà.", "dac-san-hoi-an,tre-nho-thich",
                "Fragrant rice and tender shredded chicken make a gentle, family-friendly meal.");
        ensureItem(drinkCat, "Trà đào cam sả", "Peach Lemongrass Tea", new BigDecimal("35000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of(),
                "Đào ngọt dịu quyện cam chua nhẹ và hương sả, hợp dùng sau món đậm vị.", "giai-nhiet,chua-ngot",
                "Sweet peach, tangy orange and fragrant lemongrass refresh the palate after a rich meal.");
        ensureItem(mainCat, "Phở bò tái nạm", "Rare & Flank Beef Pho", new BigDecimal("95000.0000"),
                0, 1, false, true, "AVAILABLE", true, List.of(),
                "Nước dùng nóng thơm, thịt tái mềm xen nạm béo nhẹ, hợp bữa sáng trời lạnh.", "am-bung,mon-nuoc",
                "Rare beef and tender flank in a hot, aromatic broth, ideal on a chilly morning.");
        ensureItem(appetizerCat, "Gỏi cuốn tôm thịt", "Shrimp & Pork Spring Rolls", new BigDecimal("65000.0000"),
                0, 1, false, true, "AVAILABLE", true, List.of("SHELLFISH", "PEANUT"),
                "Cuốn tươi có tôm, thịt và rau giòn, hợp mở đầu bữa ăn nhẹ nhàng.", "an-nhe,thanh-dam,it-dau-mo",
                "Fresh rolls of shrimp, pork and crisp greens make a light starter.");
        ensureItem(mainCat, "Cá kho tộ", "Caramelized Claypot Fish", new BigDecimal("135000.0000"),
                1, 1, false, true, "SOLD_OUT", true, List.of("FISH"),
                "Cá kho trong tộ thấm vị mặn ngọt, cay nhẹ, ngon khi ăn cùng cơm nóng.", "dam-da,an-cung-com",
                "Claypot fish in a sweet, savoury glaze with a mild kick, best with steamed rice.");
        ensureItem(mainCat, "Đậu hũ sốt nấm chay", "Braised Tofu & Mushrooms", new BigDecimal("75000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of(),
                "Đậu hũ mềm thấm sốt nấm ngọt thanh, hợp bữa chay nhẹ vị.", "chay,thanh-dam",
                "Soft tofu soaks up a delicate mushroom sauce for a comforting vegetarian meal.");
        ensureItem(dessertCat, "Bánh flan cà phê", "Vietnamese Coffee Flan", new BigDecimal("42000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of("MILK"),
                "Flan mềm mịn, vị béo dịu cân bằng với chút đắng thơm của cà phê.", "mem-min,ca-phe",
                "Silky flan with a hint of coffee bitterness to balance the sweetness.");
        ensureItem(mainCat, "Lẩu gà lá é", "Chicken & Basil Hotpot", new BigDecimal("260000.0000"),
                1, 3, false, true, "AVAILABLE", false, List.of(),
                "Nước lẩu gà ngọt thơm lá é, cay nhẹ, hợp quây quần ngày lạnh.", "am-bung,nhom-dong",
                "Fragrant basil and a gentle kick warm this chicken hotpot for sharing on cool days.");

        // Extended Vietnamese menu for rich AI concierge recommendations.
        ensureItem(mainCat, "Bò lúc lắc tiêu đen", "Shaking Beef Black Pepper", new BigDecimal("145000.0000"),
                1, 2, false, true, "AVAILABLE", true, List.of("SOY"),
                "Bò cắt khối đảo nhanh trên lửa lớn, thơm tiêu đen, hợp gọi chung hai người.", "dam-da,thom-tieu",
                "Quick-seared beef cubes with fragrant black pepper, a good dish to share between two.");
        ensureItem(mainCat, "Gà xào sả ớt", "Lemongrass Chili Chicken", new BigDecimal("115000.0000"),
                2, 2, false, true, "AVAILABLE", true, List.of(),
                "Thịt gà xào săn, sả thơm và ớt cay rõ vị, hợp ăn với cơm trắng.", "cay,an-cung-com",
                "Chicken stir-fried with lemongrass and fiery chilli, delicious with plain rice.");
        ensureItem(mainCat, "Bún bò Huế đặc biệt", "Special Hue Spicy Beef Noodle Soup", new BigDecimal("98000.0000"),
                2, 1, false, true, "AVAILABLE", true, List.of("SHELLFISH"),
                "Bún sợi to, nước dùng đậm vị sả và ớt, hợp người thích món nước cay nóng.", "am-bung,dac-san-hue,cay",
                "Thick rice noodles in a bold, spicy beef broth scented with lemongrass.");
        ensureItem(mainCat, "Lẩu riêu cua bắp bò", "Crab Paste & Beef Shank Hotpot", new BigDecimal("295000.0000"),
                0, 4, false, true, "AVAILABLE", true, List.of("SHELLFISH"),
                "Nước riêu cua chua dịu ăn cùng bắp bò thái mỏng, vừa cho nhóm bốn người.", "nhom-dong,am-bung,chua-diu",
                "Thin slices of beef shank in a tangy crab broth, a warming hotpot for four.");
        ensureItem(appetizerCat, "Nem rán Hà Nội", "Hanoi Crispy Spring Rolls", new BigDecimal("75000.0000"),
                0, 2, false, true, "AVAILABLE", true, List.of("GLUTEN", "EGG", "FISH"),
                "Vỏ nem rán giòn, nhân mềm thơm, hợp làm món khai vị chia đôi.", "dac-san-ha-noi,gion-rum",
                "Crisp golden wrappers give way to a tender filling in these Hanoi-style fried rolls.");
        ensureItem(appetizerCat, "Salad bơ rau củ chay", "Avocado Garden Salad", new BigDecimal("68000.0000"),
                0, 2, true, true, "AVAILABLE", true, List.of("SESAME"),
                "Bơ chín béo nhẹ xen rau củ tươi giòn, hợp mở đầu bữa chay.", "chay,an-nhe,thanh-dam",
                "Creamy avocado and crunchy vegetables make a refreshing vegetarian starter.");
        ensureItem(appetizerCat, "Canh chua cá lóc", "Sweet & Sour Snakehead Fish Soup", new BigDecimal("89000.0000"),
                1, 2, false, true, "AVAILABLE", true, List.of("FISH"),
                "Cá lóc chắc mềm trong nước canh chua ngọt thoảng cay, hợp ăn cùng cơm.", "chua-ngot,an-cung-com",
                "Tender snakehead fish in a sweet and sour broth with a touch of chilli.");
        ensureItem(drinkCat, "Trà gừng mật ong nóng", "Hot Ginger Honey Tea", new BigDecimal("38000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of(),
                "Gừng nóng thơm nồng, mật ong ngọt dịu, hợp nhâm nhi khi trời lạnh.", "am-bung,do-uong-nong",
                "Hot ginger tea mellowed with honey, perfect for sipping on a cold day.");
        ensureItem(drinkCat, "Nước chanh leo tươi", "Fresh Passion Fruit Juice", new BigDecimal("35000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of(),
                "Chanh leo thơm đậm, vị chua ngọt tươi mát, hợp dùng ngày nóng.", "giai-nhiet,chua-ngot",
                "Fresh passion fruit brings a bright balance of sweet and tart flavours.");
        ensureItem(drinkCat, "Cà phê sữa đá", "Vietnamese Iced Milk Coffee", new BigDecimal("35000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of("MILK"),
                "Cà phê đậm vị hòa sữa ngọt béo, dùng lạnh với đá.", "ca-phe,do-uong-lanh",
                "Strong Vietnamese coffee with sweet milk poured over ice.");
        ensureItem(dessertCat, "Chè khúc bạch", "Almond Panna Cotta Sweet Soup", new BigDecimal("45000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of("MILK", "TREE_NUT"),
                "Khúc bạch mềm mát, thơm sữa và hạnh nhân, hợp tráng miệng ngày hè.", "giai-nhiet,beo-nhe",
                "Silky milk jelly and almonds make a light, chilled dessert.");
        ensureItem(dessertCat, "Xôi xoài cốt dừa", "Mango Sticky Rice with Coconut Cream", new BigDecimal("52000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of(),
                "Xôi dẻo quyện cốt dừa béo thơm và xoài chín ngọt, hợp người thích món nếp.", "deo-thom,vi-dua",
                "Chewy sticky rice with ripe mango and rich coconut cream.");
        ensureItem(mainCat, "Bún chả Hà Nội", "Hanoi Grilled Pork & Vermicelli", new BigDecimal("88000.0000"),
                0, 1, false, true, "AVAILABLE", true, List.of("FISH"),
                "Chả nướng thơm ăn cùng bún và nước chấm chua ngọt, hợp bữa trưa.", "dac-san-ha-noi,chua-ngot,mon-nuong",
                "Smoky grilled pork with vermicelli and a sweet and tangy dipping sauce.");
        ensureItem(mainCat, "Chả cá Lã Vọng", "Hanoi Turmeric Fish with Dill", new BigDecimal("165000.0000"),
                0, 2, false, true, "AVAILABLE", true, List.of("FISH", "PEANUT"),
                "Cá ướp nghệ vàng thơm, dùng nóng cùng thì là và lạc, hợp chia hai người.", "dac-san-ha-noi,dam-da",
                "Turmeric-marinated fish served hot with dill and peanuts, ideal for two.");
        ensureItem(mainCat, "Sườn xào chua ngọt", "Sweet & Sour Pork Ribs", new BigDecimal("128000.0000"),
                0, 2, false, true, "AVAILABLE", true, List.of("SOY"),
                "Sườn áo sốt chua ngọt sánh, dễ ăn cùng cơm trong bữa gia đình.", "chua-ngot,tre-nho-thich,an-cung-com",
                "Pork ribs coated in a glossy sweet and sour sauce, a family favourite with rice.");
        ensureItem(mainCat, "Mì xào rau củ chay", "Vegetarian Stir-Fried Noodles", new BigDecimal("78000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of("GLUTEN", "SOY"),
                "Sợi mì xào dai nhẹ cùng rau củ giòn ngọt, vừa một phần ăn chay.", "chay,rau-cu",
                "Springy noodles stir-fried with crisp vegetables for a vegetarian lunch.");
        ensureItem(appetizerCat, "Gỏi ngó sen tôm thịt", "Lotus Stem Salad with Shrimp & Pork", new BigDecimal("85000.0000"),
                1, 2, false, true, "AVAILABLE", true, List.of("SHELLFISH", "PEANUT", "FISH"),
                "Ngó sen giòn mát trộn tôm thịt, vị chua ngọt điểm chút cay, hợp khai vị.", "chua-ngot,an-nhe",
                "Crunchy lotus stems with shrimp and pork in a tangy, mildly spicy dressing.");
        ensureItem(appetizerCat, "Súp cua nóng", "Warm Crab & Sweet Corn Soup", new BigDecimal("62000.0000"),
                0, 1, false, true, "AVAILABLE", true, List.of("SHELLFISH", "EGG"),
                "Súp nóng sánh nhẹ, vị ngọt của cua và bắp, hợp khai vị ngày lạnh.", "am-bung,an-nhe",
                "A warming, slightly thick soup with delicate crab and sweet corn.");
        ensureItem(appetizerCat, "Đậu hũ chiên sả ớt", "Crispy Lemongrass Chili Tofu", new BigDecimal("68000.0000"),
                2, 2, true, true, "AVAILABLE", true, List.of("SOY"),
                "Đậu hũ chiên giòn bên ngoài, mềm bên trong, thơm sả và cay đậm vị ớt.", "chay,cay,gion-rum",
                "Crisp tofu with a soft centre, fragrant lemongrass and a bold chilli kick.");
        ensureItem(drinkCat, "Trà sen vàng", "Golden Lotus Seed Tea", new BigDecimal("45000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of("MILK"),
                "Trà thơm nhẹ, hạt sen bùi mềm hòa vị sữa béo dịu.", "hat-sen,beo-nhe",
                "Delicate tea with tender lotus seeds and a creamy touch of milk.");
        ensureItem(drinkCat, "Nước mía tắc", "Fresh Sugarcane Juice with Kumquat", new BigDecimal("30000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of(),
                "Mía ép ngọt thanh điểm vị tắc chua thơm, hợp giải khát buổi trưa.", "giai-nhiet,chua-ngot",
                "Sweet sugarcane juice with a bright splash of tart kumquat.");
        ensureItem(drinkCat, "Cà phê trứng Hà Nội", "Hanoi Egg Coffee", new BigDecimal("48000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of("EGG", "MILK"),
                "Lớp kem trứng bông mịn phủ cà phê đậm, hợp nhâm nhi khi trời mát.", "dac-san-ha-noi,ca-phe",
                "A fluffy layer of egg cream over rich Hanoi-style coffee.");
        ensureItem(dessertCat, "Chè bưởi cốt dừa", "Pomelo Peel Sweet Soup with Coconut Cream", new BigDecimal("40000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of(),
                "Cùi bưởi giòn dai quyện cốt dừa béo thơm, hợp người thích chè sánh.", "vi-dua,gion-dai",
                "Chewy pomelo peel in a thick sweet soup with fragrant coconut cream.");
        ensureItem(dessertCat, "Kem dừa non", "Young Coconut Ice Cream", new BigDecimal("55000.0000"),
                0, 1, true, true, "AVAILABLE", true, List.of("MILK", "PEANUT"),
                "Kem lạnh mịn thơm dừa non, thêm vị bùi của lạc, hợp tráng miệng ngày nóng.", "giai-nhiet,vi-dua",
                "Smooth young coconut ice cream with a nutty peanut crunch.");
        ensureItem(mainCat, "Bún riêu cua đồng", "Hanoi Crab Noodle Soup", new BigDecimal("82000.0000"),
                0, 1, false, true, "AVAILABLE", true, List.of("SHELLFISH"),
                "Bún chan nước riêu cua đồng chua thanh, thơm dịu, hợp bữa sáng nóng hổi.", "dac-san-ha-noi,mon-nuoc,chua-diu",
                "Rice noodles in a light, tangy field crab broth, a warming breakfast.");
        ensureItem(mainCat, "Cơm tấm sườn bì chả", "Broken Rice with Grilled Pork", new BigDecimal("88000.0000"),
                0, 1, false, true, "AVAILABLE", true, List.of("EGG", "FISH"),
                "Cơm tấm hạt nhỏ ăn cùng sườn nướng thơm, bì dai và chả mềm, hợp bữa trưa no bụng.", "mon-nuong,dam-da",
                "Broken rice with smoky grilled pork, shredded pork skin and tender egg meatloaf.");
    }

    private long ensureCategory(String name, String description, int sortOrder) {
        List<Long> existing = jdbc.query(
                "SELECT id FROM menu_categories WHERE name = ? AND deleted_at IS NULL",
                (rs, i) -> rs.getLong(1), name);
        if (!existing.isEmpty()) {
            return existing.get(0);
        }
        return insertCategory(name, description, sortOrder);
    }

    private void ensureItem(long categoryId, String nameVi, String nameEn, BigDecimal price,
                            int spicyLevel, int servingSize, boolean vegetarian, boolean allergensDeclared,
                            String availability, boolean visible, List<String> allergens,
                            String description, String tags, String descriptionEn) {
        List<Long> existing = jdbc.query(
                "SELECT id FROM menu_items WHERE category_id = ? AND name_vi = ?",
                (rs, i) -> rs.getLong(1), categoryId, nameVi);
        if (!existing.isEmpty()) {
            jdbc.update("""
                    UPDATE menu_items SET description = COALESCE(description, ?), tags = COALESCE(tags, ?),
                        description_en = COALESCE(description_en, ?)
                    WHERE id = ? AND (description IS NULL OR tags IS NULL OR description_en IS NULL)
                    """, description, tags, descriptionEn, existing.get(0));
            return;
        }
        insertItem(categoryId, nameVi, nameEn, price, spicyLevel, servingSize, vegetarian,
                allergensDeclared, availability, visible, allergens, description, tags, descriptionEn);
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
                            String availability, boolean visible, List<String> allergens,
                            String description, String tags, String descriptionEn) {
        long itemId = insertAndReturnKey(
                "INSERT INTO menu_items (category_id, name_vi, name_en, price, image_url, spicy_level, serving_size, "
                        + "vegetarian, allergens_declared, availability, visible, deleted_at, description, tags, description_en) "
                        + "VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)",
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
                    ps.setString(11, description);
                    ps.setString(12, tags);
                    ps.setString(13, descriptionEn);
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

    private void seedHistoricalSalesIfMissing(LocalDateTime now, long adminId, long staffId,
                                              long minhAnhId, long hoangNamId, long lanHuongId) {
        LocalDate today = now.toLocalDate();
        seedCompletedOrder("RB-101", minhAnhId, "SV-04", today.minusDays(5).atTime(19, 0), 4,
                "Nguyễn Minh Anh", "0912345678", "Bữa tối gia đình", new BigDecimal("585000.0000"),
                adminId, staffId, List.of(
                        new SeedLine("Lẩu riêu cua bắp bò", "295000.0000", 1),
                        new SeedLine("Nem rán Hà Nội", "75000.0000", 2),
                        new SeedLine("Trà đào cam sả", "35000.0000", 4)));
        seedCompletedOrder("RB-102", hoangNamId, "TN-03", today.minusDays(3).atTime(18, 30), 4,
                "Lê Hoàng Nam", "0908765432", "Họp mặt bạn bè", new BigDecimal("727000.0000"),
                adminId, staffId, List.of(
                        new SeedLine("Phở bò tái nạm", "95000.0000", 3),
                        new SeedLine("Bún bò Huế đặc biệt", "98000.0000", 2),
                        new SeedLine("Cơm gà Hội An", "85000.0000", 2),
                        new SeedLine("Trà gừng mật ong nóng", "38000.0000", 2)));
        seedCompletedOrder("RB-103", lanHuongId, "VIP-01", today.minusDays(2).atTime(19, 30), 6,
                "Phạm Lan Hương", "0933445566", "Liên hoan nhóm", new BigDecimal("1060000.0000"),
                adminId, staffId, List.of(
                        new SeedLine("Bò lúc lắc tiêu đen", "145000.0000", 2),
                        new SeedLine("Gà xào sả ớt", "115000.0000", 2),
                        new SeedLine("Cơm gà Hội An", "85000.0000", 3),
                        new SeedLine("Nem rán Hà Nội", "75000.0000", 2),
                        new SeedLine("Chè khúc bạch", "45000.0000", 3)));
        seedCompletedOrder("RB-104", minhAnhId, "SV-02", today.minusDays(1).atTime(12, 0), 2,
                "Nguyễn Minh Anh", "0912345678", "Bữa trưa cuối tuần", new BigDecimal("497000.0000"),
                adminId, staffId, List.of(
                        new SeedLine("Phở bò tái nạm", "95000.0000", 2),
                        new SeedLine("Cơm gà Hội An", "85000.0000", 1),
                        new SeedLine("Salad bơ rau củ chay", "68000.0000", 1),
                        new SeedLine("Bánh flan cà phê", "42000.0000", 2),
                        new SeedLine("Cà phê sữa đá", "35000.0000", 2)));
    }

    private record SeedLine(String nameVi, String unitPrice, int quantity) {}

    private void seedCompletedOrder(String code, long customerId, String tableCode, LocalDateTime startTime,
                                    int partySize, String contactName, String contactPhone, String note,
                                    BigDecimal total, long adminId, long staffId, List<SeedLine> items) {
        Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM reservations WHERE code = ?", Integer.class, code);
        if (exists != null && exists > 0) {
            return;
        }
        long tableId = findTableId(tableCode);
        LocalDateTime createdAt = startTime.minusHours(4);
        LocalDateTime confirmedAt = startTime.minusHours(3);
        LocalDateTime checkedInAt = startTime;
        LocalDateTime completedAt = startTime.plusHours(2);
        long id = insertAndReturnKey(
                "INSERT INTO reservations (code, customer_id, table_id, start_time, end_time, party_size, "
                        + "contact_name, contact_phone, note, source, estimated_total, status, created_at, updated_at, "
                        + "confirmed_at, checked_in_at, completed_at) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'WEB', ?, 'COMPLETED', ?, ?, ?, ?, ?)",
                ps -> {
                    ps.setString(1, code);
                    ps.setLong(2, customerId);
                    ps.setLong(3, tableId);
                    ps.setTimestamp(4, Timestamp.valueOf(startTime));
                    ps.setTimestamp(5, Timestamp.valueOf(completedAt));
                    ps.setInt(6, partySize);
                    ps.setString(7, contactName);
                    ps.setString(8, contactPhone);
                    ps.setString(9, note);
                    ps.setBigDecimal(10, total);
                    ps.setTimestamp(11, Timestamp.valueOf(createdAt));
                    ps.setTimestamp(12, Timestamp.valueOf(completedAt));
                    ps.setTimestamp(13, Timestamp.valueOf(confirmedAt));
                    ps.setTimestamp(14, Timestamp.valueOf(checkedInAt));
                    ps.setTimestamp(15, Timestamp.valueOf(completedAt));
                });
        insertLog(id, customerId, "CUSTOMER", "CREATE", null, "PENDING", tableId, createdAt);
        insertLog(id, adminId, "ADMIN", "CONFIRM", "PENDING", "CONFIRMED", tableId, confirmedAt);
        insertLog(id, staffId, "RECEPTIONIST", "CHECK_IN", "CONFIRMED", "CHECKED_IN", tableId, checkedInAt);
        insertLog(id, staffId, "RECEPTIONIST", "COMPLETE", "CHECKED_IN", "COMPLETED", tableId, completedAt);
        for (SeedLine line : items) {
            insertReservationItem(id, line.nameVi(), new BigDecimal(line.unitPrice()), line.quantity(), null);
        }
    }

    private long findTableId(String code) {
        Long id = jdbc.queryForObject("SELECT id FROM dining_tables WHERE code = ?", Long.class, code);
        if (id == null) {
            throw new IllegalStateException("Missing seeded table: " + code);
        }
        return id;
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
