package com.example.backend.menu;

import com.example.backend.booking.service.ReservationItemService;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class MenuIntegrationTests {

    private static final String ADMIN_CATEGORIES = "/admin/menu/categories";
    private static final String ADMIN_ITEMS = "/admin/menu/items";
    private static final String STAFF_ITEMS = "/staff/menu/items";
    private static final String PUBLIC_ITEMS = "/menu/items";
    private static final String PUBLIC_CATEGORIES = "/menu/categories";

    @LocalServerPort
    int port;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    ReservationItemService reservationItems;

    private final HttpClient http = HttpClient.newHttpClient();
    private String adminToken;
    private String receptionistToken;
    private String customerToken;
    private long customerId;

    @DynamicPropertySource
    static void configureDatasource(DynamicPropertyRegistry properties) {
        String mysqlUrl = System.getenv("MENU_TEST_MYSQL_URL");
        if (mysqlUrl == null || mysqlUrl.isBlank()) {
            properties.add("spring.datasource.url", () -> "jdbc:h2:mem:menu");
            properties.add("spring.datasource.username", () -> "sa");
            properties.add("spring.datasource.password", () -> "");
            properties.add("spring.flyway.enabled", () -> false);
            properties.add("spring.jpa.hibernate.ddl-auto", () -> "create-drop");
            return;
        }
        properties.add("spring.datasource.url", () -> mysqlUrl);
        properties.add("spring.datasource.username", () -> System.getenv("MENU_TEST_MYSQL_USER"));
        properties.add("spring.datasource.password", () -> System.getenv("MENU_TEST_MYSQL_PASSWORD"));
    }

    @BeforeAll
    void createUsers() throws Exception {
        JSONObject admin = register("admin.t06@example.com");
        jdbc.update("update users set role = 'ADMIN' where id = ?", admin.getJSONObject("user").getLong("id"));
        adminToken = admin.getString("token");
        JSONObject customer = register("customer.t06@example.com");
        customerToken = customer.getString("token");
        customerId = customer.getJSONObject("user").getLong("id");
        assertStatus(201, request("POST", "/admin/users", adminToken, new JSONObject(Map.of(
                "email", "staff.t06@example.com", "password", "T06-staff-test-only!", "fullName", "Staff fixture",
                "phone", "0901234567"))));
        receptionistToken = object(200, request("POST", "/auth/login", null, new JSONObject(Map.of(
                "email", "staff.t06@example.com", "password", "T06-staff-test-only!")))).getString("token");
    }

    @Test
    void publicCatalogShowsOnlyPublishedItemsAndReportsSoldOutAndAllergenState() throws Exception {
        long first = addCategory("Transparency first", true, -10);
        long second = addCategory("Transparency second", true, -9);
        long inactive = addCategory("Transparency inactive", false, -8);
        long soldOut = addItem(item(first, "Kitchen salad").put("availability", "SOLD_OUT")
                .put("vegetarian", true).put("allergensDeclared", true).put("allergens", new JSONArray()));
        long allergenic = addItem(item(first, "Milk salad").put("vegetarian", true)
                .put("allergensDeclared", true).put("allergens", new JSONArray(List.of("MILK"))));
        long unknown = addItem(item(first, "Unknown salad").put("vegetarian", true));
        long hidden = addItem(item(first, "Hidden salad").put("visible", false));
        long inactiveItem = addItem(item(inactive, "Inactive salad"));

        List<Long> publicCategories = ids(request("GET", PUBLIC_CATEGORIES, null, null));
        assertTrue(publicCategories.indexOf(first) >= 0 && publicCategories.indexOf(second) > publicCategories.indexOf(first));
        assertFalse(publicCategories.contains(inactive));
        assertEquals(List.of(soldOut, allergenic, unknown),
                ids(request("GET", PUBLIC_ITEMS + "?categoryId=" + first, null, null)));
        String filtered = PUBLIC_ITEMS + "?categoryId=" + first
                + "&keyword=SALAD&minPrice=80000&maxPrice=90000&vegetarian=true&excludeAllergens=MILK";
        assertEquals(List.of(soldOut), ids(request("GET", filtered, null, null)));

        JSONObject publicItem = object(200, request("GET", PUBLIC_ITEMS + "/" + soldOut, null, null));
        assertEquals("SOLD_OUT", publicItem.getString("availability"));
        assertFalse(publicItem.getBoolean("orderable"));
        assertTrue(publicItem.getBoolean("allergensDeclared"));
        assertEquals(0, publicItem.getJSONArray("allergens").length());
        assertTrue(object(200, request("GET", PUBLIC_ITEMS + "/" + unknown, null, null)).isNull("allergens"));
        assertStatus(404, request("GET", PUBLIC_ITEMS + "/" + hidden, null, null));
        assertStatus(404, request("GET", PUBLIC_ITEMS + "/" + inactiveItem, null, null));
        assertStatus(404, request("GET", PUBLIC_ITEMS + "/999999999", null, null));
    }

    @Test
    void adminManagesCategoriesItemsAndVisibilityAndRejectsInvalidWrites() throws Exception {
        long category = addCategory("Main dishes", true, 10);
        long another = addCategory("Side dishes", true, 11);
        assertStatus(409, request("POST", ADMIN_CATEGORIES, adminToken, new JSONObject().put("name", " MAIN DISHES ")));
        assertStatus(409, request("PUT", ADMIN_CATEGORIES + "/" + another, adminToken,
                new JSONObject().put("name", "main dishes")));
        JSONObject savedCategory = object(200, request("PUT", ADMIN_CATEGORIES + "/" + category, adminToken,
                new JSONObject(Map.of("name", "Updated dishes", "description", "Changed description", "sortOrder", 12))));
        assertEquals(12, savedCategory.getInt("sortOrder"));
        assertEquals("Updated dishes", object(200, request("GET", ADMIN_CATEGORIES + "/" + category, adminToken, null))
                .getString("name"));
        assertTrue(ids(request("GET", ADMIN_CATEGORIES, adminToken, null)).contains(category));

        long id = addItem(item(category, "Avocado bowl").put("description", "Fresh avocado")
                .put("descriptionEn", "Fresh avocado bowl").put("tags", "an-nhe"));
        assertEquals("Fresh avocado", object(200, request("GET", ADMIN_ITEMS + "/" + id, adminToken, null))
                .getString("description"));
        assertEquals("Fresh avocado bowl", object(200, request("GET", PUBLIC_ITEMS + "/" + id, null, null))
                .getString("descriptionEn"));
        assertStatus(400, request("POST", ADMIN_ITEMS, adminToken, item(category, "Long English description")
                .put("descriptionEn", "x".repeat(401))));
        assertStatus(400, request("POST", ADMIN_ITEMS, adminToken, item(category, "Long description")
                .put("description", "x".repeat(401))));
        assertStatus(400, request("POST", ADMIN_ITEMS, adminToken, item(category, "Long tags")
                .put("tags", "x".repeat(256))));
        long sameNameElsewhere = addItem(item(another, "Avocado bowl"));
        assertStatus(409, request("POST", ADMIN_ITEMS, adminToken, item(category, " AVOCADO BOWL ")));
        assertStatus(409, request("PUT", ADMIN_ITEMS + "/" + sameNameElsewhere, adminToken, item(category, "Avocado bowl")));
        assertStatus(409, request("DELETE", ADMIN_CATEGORIES + "/" + category, adminToken, null));
        assertStatus(400, request("PUT", ADMIN_ITEMS + "/" + id, adminToken, item(category, "Avocado bowl").put("price", 0)));
        assertStatus(400, request("POST", ADMIN_ITEMS, adminToken, item(category, "Invalid spice").put("spicyLevel", 4)));
        assertStatus(400, request("POST", ADMIN_ITEMS, adminToken, item(category, "Invalid size").put("servingSize", 0)));
        assertStatus(400, request("POST", ADMIN_ITEMS, adminToken,
                item(category, "Invalid image").put("imageUrl", "http://example.com/dish.jpg")));
        assertStatus(400, request("POST", ADMIN_ITEMS, adminToken, item(category, "Undeclared allergens")
                .put("allergensDeclared", false).put("allergens", new JSONArray(List.of("EGG")))));
        assertStatus(404, request("POST", ADMIN_ITEMS, adminToken, item(999999999, "Missing category")));

        String adminPath = ADMIN_ITEMS + "/" + id;
        JSONObject updated = object(200, request("PUT", adminPath, adminToken, item(category, "Avocado soup")
                .put("description", "  Smooth soup  ")
                .put("price", 93000).put("allergensDeclared", true).put("allergens", new JSONArray(List.of("EGG")))
                .put("spicyLevel", 3).put("servingSize", 20).put("imageUrl", "https://example.com/menu/dish.jpg")));
        assertEquals(93000, updated.getInt("price"));
        assertEquals("Smooth soup", updated.getString("description"));
        assertEquals("an-nhe", updated.getString("tags"));
        assertEquals("Fresh avocado bowl", updated.getString("descriptionEn"));
        var translated = object(200, request("PUT", adminPath, adminToken, item(category, "Avocado soup")
                .put("descriptionEn", "  Creamy avocado soup  ")));
        assertEquals("Creamy avocado soup", translated.getString("descriptionEn"));
        var unchanged = object(200, request("PUT", adminPath, adminToken, item(category, "Avocado soup")
                .put("descriptionEn", JSONObject.NULL)));
        assertEquals("Creamy avocado soup", unchanged.getString("descriptionEn"));
        assertEquals("EGG", updated.getJSONArray("allergens").getString(0));
        assertEquals("Avocado soup", object(200, request("GET", adminPath, adminToken, null)).getString("nameVi"));
        assertTrue(ids(request("GET", ADMIN_ITEMS, adminToken, null)).contains(id));

        String visibility = adminPath + "/visibility";
        assertFalse(object(200, request("PATCH", visibility, adminToken, new JSONObject().put("visible", false)))
                .getBoolean("visible"));
        assertStatus(404, request("GET", PUBLIC_ITEMS + "/" + id, null, null));
        assertTrue(object(200, request("PATCH", visibility, adminToken, new JSONObject().put("visible", true)))
                .getBoolean("orderable"));
        assertStatus(200, request("GET", PUBLIC_ITEMS + "/" + id, null, null));

        assertStatus(204, request("DELETE", adminPath, adminToken, null));
        assertEquals(0, jdbc.queryForObject("select count(*) from menu_items where id = ?", Integer.class, id));
        assertStatus(204, request("DELETE", ADMIN_CATEGORIES + "/" + category, adminToken, null));
        assertStatus(404, request("GET", ADMIN_CATEGORIES + "/" + category, adminToken, null));
    }

    @Test
    void staffSeeHiddenItemsAndCanChangeAvailabilityButCannotChangePricesOrVisibility() throws Exception {
        long category = addCategory("Operations dishes", true, 20);
        long hidden = addItem(item(category, "Staff only").put("visible", false));
        long published = addItem(item(category, "Staff published"));
        String patch = STAFF_ITEMS + "/" + published + "/availability";

        assertStatus(401, request("GET", STAFF_ITEMS, null, null));
        assertStatus(403, request("GET", STAFF_ITEMS, customerToken, null));
        assertStatus(403, request("PATCH", patch, customerToken, new JSONObject().put("availability", "SOLD_OUT")));
        assertTrue(ids(request("GET", STAFF_ITEMS, receptionistToken, null)).contains(hidden));
        assertStatus(403, request("GET", ADMIN_ITEMS, receptionistToken, null));
        assertStatus(403, request("PUT", ADMIN_ITEMS + "/" + published, receptionistToken,
                item(category, "Staff published").put("price", 1)));
        assertStatus(403, request("PATCH", ADMIN_ITEMS + "/" + hidden + "/visibility", receptionistToken,
                new JSONObject().put("visible", true)));
        assertStatus(400, request("PATCH", patch, receptionistToken, new JSONObject().put("availability", "INVALID")));

        JSONObject soldOut = object(200, request("PATCH", patch, receptionistToken, new JSONObject(Map.of(
                "availability", "SOLD_OUT", "price", 1))));
        assertEquals(85000, soldOut.getInt("price"));
        assertEquals("SOLD_OUT", soldOut.getString("availability"));
        assertFalse(soldOut.getBoolean("orderable"));
        assertFalse(object(200, request("GET", PUBLIC_ITEMS + "/" + published, null, null)).getBoolean("orderable"));
        assertTrue(object(200, request("PATCH", patch, adminToken, new JSONObject().put("availability", "AVAILABLE")))
                .getBoolean("orderable"));
    }

    @Test
    void deletingReferencedItemPreservesSnapshotAndAllowsArchivingItsEmptyCategory() throws Exception {
        long category = addCategory("Historical dishes", true, 30);
        long id = addItem(item(category, "Current recipe"));
        long areaId = object(201, request("POST", "/admin/areas", adminToken,
                new JSONObject().put("name", "Menu test floor"))).getLong("id");
        long tableId = object(201, request("POST", "/admin/tables", adminToken, new JSONObject()
                .put("areaId", areaId).put("code", "MENU-1").put("capacity", 2))).getLong("id");
        jdbc.update("""
                insert into reservations (code, customer_id, table_id, start_time, end_time, party_size,
                    contact_name, contact_phone, source, status, estimated_total, created_at, updated_at)
                values ('RB261216-T0601', ?, ?, '2026-12-16 18:00:00', '2026-12-16 20:00:00', 2,
                    'Menu fixture', '0901234567', 'WEB', 'CONFIRMED', 140000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, customerId, tableId);
        long reservationId = jdbc.queryForObject("select id from reservations where code = 'RB261216-T0601'", Long.class);
        jdbc.update("""
                insert into reservation_items (reservation_id, menu_item_id, item_name, unit_price, quantity, line_total)
                values (?, ?, 'Recorded recipe', 70000, 2, 140000)
                """, reservationId, id);
        assertStatus(200, request("PATCH", STAFF_ITEMS + "/" + id + "/availability", receptionistToken,
                new JSONObject().put("availability", "SOLD_OUT")));
        assertStatus(204, request("DELETE", ADMIN_ITEMS + "/" + id, adminToken, null));
        assertStatus(404, request("GET", PUBLIC_ITEMS + "/" + id, null, null));
        assertStatus(404, request("GET", ADMIN_ITEMS + "/" + id, adminToken, null));
        assertFalse(ids(request("GET", STAFF_ITEMS, receptionistToken, null)).contains(id));
        assertStatus(404, request("PATCH", STAFF_ITEMS + "/" + id + "/availability", receptionistToken,
                new JSONObject().put("availability", "AVAILABLE")));
        assertNotNull(jdbc.queryForObject("select deleted_at from menu_items where id = ?", java.sql.Timestamp.class, id));

        assertStatus(204, request("DELETE", ADMIN_CATEGORIES + "/" + category, adminToken, null));
        assertStatus(404, request("GET", ADMIN_CATEGORIES + "/" + category, adminToken, null));
        assertFalse(ids(request("GET", PUBLIC_CATEGORIES, null, null)).contains(category));
        assertFalse(ids(request("GET", ADMIN_CATEGORIES, adminToken, null)).contains(category));
        assertStatus(404, request("POST", ADMIN_ITEMS, adminToken, item(category, "After archiving")));
        var snapshot = jdbc.queryForMap("select menu_item_id, item_name, unit_price, quantity from reservation_items "
                + "where reservation_id = ?", reservationId);
        assertEquals(id, ((Number) snapshot.get("menu_item_id")).longValue());
        assertEquals("Recorded recipe", snapshot.get("item_name"));
        assertEquals(70000, ((Number) snapshot.get("unit_price")).intValue());
        assertEquals(2, ((Number) snapshot.get("quantity")).intValue());
        assertEquals(0, new BigDecimal("140000").compareTo(reservationItems.calculateSubtotal(reservationId)));
    }

    private JSONObject register(String email) throws Exception {
        return object(201, request("POST", "/auth/register", null, new JSONObject(Map.of("email", email,
                "password", "T06-registration-test-only!", "confirmPassword", "T06-registration-test-only!",
                "fullName", "Menu fixture", "phone", "0901234567"))));
    }

    private long addCategory(String name, boolean active, int sortOrder) throws Exception {
        return object(201, request("POST", ADMIN_CATEGORIES, adminToken,
                new JSONObject(Map.of("name", name, "active", active, "sortOrder", sortOrder)))).getLong("id");
    }

    private long addItem(JSONObject input) throws Exception {
        return object(201, request("POST", ADMIN_ITEMS, adminToken, input)).getLong("id");
    }

    private static JSONObject item(long category, String name) {
        return new JSONObject(Map.of("categoryId", category, "nameVi", name, "price", 85000));
    }

    private HttpResponse<String> request(String method, String path, String token, JSONObject body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
                .timeout(Duration.ofSeconds(10)).method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(body.toString()));
        if (token != null) {
            request.header("Authorization", "Bearer " + token);
        }
        if (body != null) {
            request.header("Content-Type", "application/json");
        }
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static List<Long> ids(HttpResponse<String> response) throws Exception {
        assertStatus(200, response);
        JSONArray array = new JSONArray(response.body());
        List<Long> ids = new ArrayList<>();
        for (int index = 0; index < array.length(); index++) {
            ids.add(array.getJSONObject(index).getLong("id"));
        }
        return ids;
    }

    private static JSONObject object(int status, HttpResponse<String> response) throws Exception {
        assertStatus(status, response);
        return new JSONObject(response.body());
    }

    private static void assertStatus(int status, HttpResponse<String> response) {
        assertEquals(status, response.statusCode(), response.body());
    }
}
