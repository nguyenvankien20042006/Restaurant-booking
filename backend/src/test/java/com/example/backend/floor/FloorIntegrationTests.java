package com.example.backend.floor;

import org.json.JSONArray;
import org.json.JSONException;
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

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class FloorIntegrationTests {
    private static final String AREAS = "/admin/areas";
    private static final String TABLES = "/admin/tables";

    @LocalServerPort
    int port;

    @Autowired
    JdbcTemplate jdbc;

    private final HttpClient http = HttpClient.newHttpClient();
    private String adminToken;
    private String customerToken;
    private String receptionistToken;
    private long customerId;

    @DynamicPropertySource
    static void configureDatasource(DynamicPropertyRegistry properties) {
        String mysql = System.getenv("FLOOR_TEST_MYSQL_URL");
        if (mysql == null || mysql.isBlank()) {
            properties.add("spring.datasource.url", () -> "jdbc:h2:mem:floor");
            properties.add("spring.datasource.username", () -> "sa");
            properties.add("spring.datasource.password", () -> "");
            properties.add("spring.flyway.enabled", () -> false);
            properties.add("spring.jpa.hibernate.ddl-auto", () -> "create-drop");
        } else {
            properties.add("spring.datasource.url", () -> mysql);
            properties.add("spring.datasource.username", () -> System.getenv("FLOOR_TEST_MYSQL_USER"));
            properties.add("spring.datasource.password", () -> System.getenv("FLOOR_TEST_MYSQL_PASSWORD"));
        }
    }

    @BeforeAll
    void createUsers() throws Exception {
        JSONObject admin = register("admin");
        jdbc.update("update users set role = 'ADMIN' where id = ?", admin.getJSONObject("user").getLong("id"));
        adminToken = admin.getString("token");
        JSONObject staff = register("receptionist");
        jdbc.update("update users set role = 'RECEPTIONIST' where id = ?", staff.getJSONObject("user").getLong("id"));
        receptionistToken = staff.getString("token");
        JSONObject customer = register("customer");
        customerToken = customer.getString("token");
        customerId = customer.getJSONObject("user").getLong("id");
    }

    @Test
    void managesAreasAndFiltersPublicTables() throws Exception {
        long patio = createArea("Patio floor", true);
        long indoors = createArea("Indoor floor", true);
        long small = createTable(patio, "P-1", 2);
        long large = createTable(patio, "P-2", 8);
        long other = createTable(indoors, "I-1", 8);

        assertCode(409, "AREA_NAME_EXISTS", write("POST", AREAS, area(" PATIO FLOOR ", true)));
        JSONObject edited = object(200, write("PUT", AREAS + "/" + patio, area("Patio renewed", true)
                .put("sortOrder", -1).put("description", "Outdoor seating")));
        assertEquals(-1, edited.getInt("sortOrder"));
        assertEquals("Outdoor seating", edited.getString("description"));
        assertEquals("Patio renewed", object(200, request("GET", AREAS + "/" + patio, adminToken, null)).getString("name"));
        assertTrue(ids(request("GET", AREAS, adminToken, null)).contains(patio));
        assertEquals(List.of(large), ids(request("GET", "/tables?areaId=" + patio + "&minCapacity=8", null, null)));
        assertTrue(ids(request("GET", "/tables?minCapacity=8", null, null)).contains(other));
        assertCode(400, "VALIDATION_ERROR", request("GET", "/tables?minCapacity=21", null, null));
        assertCode(400, "VALIDATION_ERROR", request("GET", "/tables?areaId=0", null, null));

        assertCode(409, "AREA_HAS_ACTIVE_TABLES", write("PUT", AREAS + "/" + patio, area("Patio renewed", false)));
        assertCode(409, "AREA_NOT_EMPTY", write("DELETE", AREAS + "/" + patio, null));
        assertStatus(200, changeStatus(small, "INACTIVE"));
        assertStatus(200, changeStatus(large, "INACTIVE"));
        assertStatus(200, write("PUT", AREAS + "/" + patio, area("Patio renewed", false)));
        assertFalse(ids(request("GET", "/areas", null, null)).contains(patio));
        assertEquals(List.of(), ids(request("GET", "/tables?areaId=" + patio, null, null)));
        assertCode(409, "AREA_INACTIVE", changeStatus(large, "ACTIVE"));
        assertCode(409, "AREA_INACTIVE", write("POST", TABLES, table(patio, "P-3", 2)));
        assertCode(409, "AREA_NOT_EMPTY", write("DELETE", AREAS + "/" + patio, null));

        assertStatus(204, write("DELETE", TABLES + "/" + small, null));
        assertStatus(204, write("DELETE", TABLES + "/" + large, null));
        assertEquals(0, jdbc.queryForObject("select count(*) from dining_tables where id in (?, ?)",
                Integer.class, small, large));
        assertStatus(204, write("DELETE", AREAS + "/" + patio, null));
        assertStatus(404, request("GET", AREAS + "/" + patio, adminToken, null));
    }

    @Test
    void normalizesCodesAndProtectsUnfinishedReservationsAndHistoricalReferences() throws Exception {
        long area = createArea("History floor", true);
        long id = createTable(area, " h-1 ", 10);
        String path = TABLES + "/" + id;
        assertEquals("H-1", object(200, request("GET", path, adminToken, null)).getString("code"));
        assertTrue(ids(request("GET", TABLES, adminToken, null)).contains(id));

        assertCode(409, "TABLE_CODE_EXISTS", write("POST", TABLES, table(area, "H-1", 10)));
        assertCode(400, "VALIDATION_ERROR", write("POST", TABLES, table(area, "H-2", 21)));
        assertCode(400, "VALIDATION_ERROR", write("POST", TABLES, table(area, "H_2", 1)));
        JSONObject updated = object(200, write("PUT", path, table(area, "H-1", 10)
                .put("positionX", 16).put("positionY", 24).put("note", "Private floor note")));
        assertEquals(16, updated.getInt("positionX"));
        assertEquals(24, updated.getInt("positionY"));
        assertEquals("Private floor note", updated.getString("note"));
        assertTrue(new JSONArray(assertStatus(200, request("GET", "/tables?areaId=" + area, null, null)))
                .getJSONObject(0).isNull("note"));

        addReservation(id, "RB261219-HIST1", "CONFIRMED", 6, now().plusDays(2));
        assertCode(409, "TABLE_CAPACITY_CONFLICT", write("PUT", path, table(area, "H-1", 5)));
        assertEquals(6, object(200, write("PUT", path, table(area, "H-1", 6))).getInt("capacity"));
        assertCode(409, "TABLE_HAS_UNFINISHED_RESERVATIONS", write("DELETE", path, null));
        jdbc.update("update reservations set status = 'COMPLETED' where code = 'RB261219-HIST1'");

        assertStatus(204, write("DELETE", path, null));
        assertStatus(404, request("GET", path, adminToken, null));
        assertFalse(ids(request("GET", TABLES, adminToken, null)).contains(id));
        assertNotNull(jdbc.queryForObject("select deleted_at from dining_tables where id = ?", LocalDateTime.class, id));
        assertStatus(204, write("DELETE", AREAS + "/" + area, null));
        assertNotNull(jdbc.queryForObject("select deleted_at from areas where id = ?", LocalDateTime.class, area));
        assertEquals(id, jdbc.queryForObject("""
                select r.table_id from reservations r join dining_tables t on t.id = r.table_id
                join areas a on a.id = t.area_id where r.code = 'RB261219-HIST1'
                """, Long.class));
    }

    @Test
    void blocksInServiceTablesAndReturnsOnlyUpcomingReservationsNeedingAnotherTable() throws Exception {
        long area = createArea("Service floor", true);
        long inService = createTable(area, "S-1", 8);
        long upcoming = createTable(area, "S-2", 8);
        LocalDateTime next = now().plusDays(3);
        addReservation(inService, "RB261219-SERV1", "CHECKED_IN", 4, now().minusMinutes(30));
        addReservation(upcoming, "RB261219-SERV5", "CONFIRMED", 3, now().minusMinutes(5));
        addReservation(upcoming, "RB261219-SERV2", "CONFIRMED", 4, next);
        addReservation(upcoming, "RB261219-SERV3", "PENDING", 2, next.plusHours(3));
        addReservation(upcoming, "RB261219-SERV4", "CANCELLED", 6, next.plusDays(1));

        assertCode(409, "TABLE_IN_SERVICE", changeStatus(inService, "INACTIVE"));
        assertCode(400, "VALIDATION_ERROR", changeStatus(upcoming, "RETIRED"));
        JSONObject inactive = object(200, changeStatus(upcoming, "INACTIVE"));
        assertEquals("INACTIVE", inactive.getJSONObject("table").getString("status"));
        JSONArray affected = inactive.getJSONArray("affectedReservations");
        assertEquals(3, affected.length());
        assertEquals("RB261219-SERV5", affected.getJSONObject(0).getString("code"));
        assertEquals("RB261219-SERV2", affected.getJSONObject(1).getString("code"));
        assertTrue(affected.getJSONObject(1).getBoolean("needsTableChange"));
        assertTrue(affected.getJSONObject(1).getString("startTime").endsWith("+07:00"));
        assertEquals("RB261219-SERV3", affected.getJSONObject(2).getString("code"));
        assertEquals("CONFIRMED", jdbc.queryForObject("select status from reservations where code = 'RB261219-SERV2'",
                String.class));
        assertEquals(List.of(inService), ids(request("GET", "/tables?areaId=" + area, null, null)));
        assertEquals(3, object(200, changeStatus(upcoming, "INACTIVE")).getJSONArray("affectedReservations").length());
        assertEquals(0, object(200, changeStatus(upcoming, "ACTIVE")).getJSONArray("affectedReservations").length());
        assertEquals(List.of(inService, upcoming), ids(request("GET", "/tables?areaId=" + area, null, null)));
    }

    @Test
    void deniesAdminEndpointsToAnonymousCustomersAndReceptionists() throws Exception {
        assertCode(401, "AUTH_REQUIRED", request("GET", AREAS, null, null));
        assertCode(403, "ACCESS_DENIED", request("GET", TABLES, customerToken, null));
        assertCode(403, "ACCESS_DENIED", request("POST", AREAS, receptionistToken, area("Restricted", true)));
        assertCode(403, "ACCESS_DENIED", request("PATCH", TABLES + "/1/status", receptionistToken,
                new JSONObject().put("status", "INACTIVE")));
    }

    private JSONObject register(String role) throws Exception {
        String password = "T08-test-fixture!";
        return object(201, request("POST", "/auth/register", null, new JSONObject()
                .put("email", role + ".t08@example.com").put("password", password).put("confirmPassword", password)
                .put("fullName", "Floor test").put("phone", "0901234567")));
    }

    private long createArea(String name, boolean active) throws Exception {
        return object(201, write("POST", AREAS, area(name, active))).getLong("id");
    }

    private long createTable(long area, String code, int capacity) throws Exception {
        return object(201, write("POST", TABLES, table(area, code, capacity))).getLong("id");
    }

    private void addReservation(long table, String code, String status, int partySize, LocalDateTime start) {
        jdbc.update("""
                insert into reservations (code, customer_id, table_id, start_time, end_time, party_size,
                    contact_name, contact_phone, source, status, estimated_total, created_at, updated_at)
                values (?, ?, ?, ?, ?, ?, 'Floor fixture', '0901234567', 'WEB', ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, code, customerId, table, start, start.plusHours(2), partySize, status);
    }

    private static LocalDateTime now() {
        return LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh")).truncatedTo(ChronoUnit.SECONDS);
    }

    private static JSONObject area(String name, boolean active) throws JSONException {
        return new JSONObject().put("name", name).put("active", active);
    }

    private static JSONObject table(long area, String code, int capacity) throws JSONException {
        return new JSONObject().put("areaId", area).put("code", code).put("capacity", capacity);
    }

    private HttpResponse<String> changeStatus(long id, String status) throws Exception {
        return write("PATCH", TABLES + "/" + id + "/status", new JSONObject().put("status", status));
    }

    private HttpResponse<String> write(String method, String path, JSONObject body) throws Exception {
        return request(method, path, adminToken, body);
    }

    private HttpResponse<String> request(String method, String path, String token, JSONObject body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + path))
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(body.toString()));
        if (body != null) {
            request.header("Content-Type", "application/json");
        }
        if (token != null) {
            request.header("Authorization", "Bearer " + token);
        }
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static String assertStatus(int status, HttpResponse<String> response) {
        assertEquals(status, response.statusCode(), response.body());
        return response.body();
    }

    private static JSONObject object(int status, HttpResponse<String> response) throws JSONException {
        return new JSONObject(assertStatus(status, response));
    }

    private static void assertCode(int status, String code, HttpResponse<String> response) throws JSONException {
        assertEquals(code, object(status, response).getString("code"));
    }

    private static List<Long> ids(HttpResponse<String> response) throws JSONException {
        JSONArray result = new JSONArray(assertStatus(200, response));
        List<Long> ids = new ArrayList<>();
        for (int i = 0; i < result.length(); i++) {
            ids.add(result.getJSONObject(i).getLong("id"));
        }
        return ids;
    }
}
