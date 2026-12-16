package com.example.backend.booking;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class AvailabilityIntegrationTests {

    private static final String SEARCH_DATE = "2026-12-17";

    @LocalServerPort
    int port;

    @Autowired
    JdbcTemplate jdbc;

    private final HttpClient http = HttpClient.newHttpClient();
    private final List<Long> areas = new ArrayList<>();
    private final List<Long> tables = new ArrayList<>();
    private Long customerId;
    private int reservationNumber;

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry properties) {
        String mysql = System.getenv("BOOKING_TEST_MYSQL_URL");
        if (mysql == null || mysql.isBlank()) {
            properties.add("spring.datasource.url", () -> "jdbc:h2:mem:availability");
            properties.add("spring.datasource.username", () -> "sa");
            properties.add("spring.datasource.password", () -> "");
            properties.add("spring.flyway.enabled", () -> false);
            properties.add("spring.jpa.hibernate.ddl-auto", () -> "create-drop");
        } else {
            properties.add("spring.datasource.url", () -> mysql);
            properties.add("spring.datasource.username", () -> System.getenv("BOOKING_TEST_MYSQL_USER"));
            properties.add("spring.datasource.password", () -> System.getenv("BOOKING_TEST_MYSQL_PASSWORD"));
        }
    }

    @TestConfiguration
    static class FixedClock {
        @Bean
        @Primary
        Clock availabilityClock() {
            return Clock.fixed(Instant.parse("2026-12-16T05:00:00Z"), ZoneOffset.UTC);
        }
    }

    @BeforeEach
    void createCustomer() {
        jdbc.update("""
                insert into users (email, password_hash, full_name, phone, preferred_language, role, status,
                                   created_at, updated_at)
                values ('fixture.t10@example.test', '!', 'Availability fixture', '0901234567', 'vi', 'CUSTOMER',
                        'LOCKED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """);
        customerId = jdbc.queryForObject("select id from users where email = 'fixture.t10@example.test'", Long.class);
    }

    @AfterEach
    void removeFixtures() {
        if (customerId != null) {
            jdbc.update("delete from reservations where customer_id = ?", customerId);
        }
        tables.forEach(id -> jdbc.update("delete from dining_tables where id = ?", id));
        areas.forEach(id -> jdbc.update("delete from areas where id = ?", id));
        if (customerId != null) {
            jdbc.update("delete from users where id = ?", customerId);
        }
    }

    @Test
    void validatesPublicInputAndHonorsLocalTimeBoundaries() throws Exception {
        assertError(400, "VALIDATION_ERROR", "date=2026-12-17&time=19:00");
        assertError(400, "VALIDATION_ERROR", "date=2026-02-30&time=19:00&partySize=4");
        assertError(400, "VALIDATION_ERROR", "date=2026-12-17&time=20:00:00&partySize=4");
        assertError(400, "VALIDATION_ERROR", "date=2026-12-17&time=24:00&partySize=4");
        assertError(400, "VALIDATION_ERROR", query(SEARCH_DATE, "19:00", 0, null));
        assertError(400, "VALIDATION_ERROR", query(SEARCH_DATE, "19:00", 21, null));
        assertError(400, "VALIDATION_ERROR", query(SEARCH_DATE, "19:00", 4, 0L));

        assertError(422, "BOOKING_LEAD_TIME_VIOLATION", query("2026-12-16", "13:59", 4, null));
        JSONObject exactLeadTime = response(200, query("2026-12-16", "14:00", 4, null));
        assertEquals("2026-12-16T14:00:00+07:00", exactLeadTime.getString("startTime"));
        assertEquals("2026-12-16T16:00:00+07:00", exactLeadTime.getString("endTime"));
        assertError(422, "INVALID_TIME_STEP", query("2026-12-16", "14:01", 4, null));
        assertError(422, "OUTSIDE_OPENING_HOURS", query(SEARCH_DATE, "09:30", 4, null));
        assertEquals("2026-12-17T10:00:00+07:00",
                response(200, query(SEARCH_DATE, "10:00", 1, null)).getString("startTime"));
        assertEquals("2026-12-17T22:00:00+07:00",
                response(200, query(SEARCH_DATE, "20:00", 20, null)).getString("endTime"));
        assertError(422, "OUTSIDE_OPENING_HOURS", query(SEARCH_DATE, "20:30", 4, null));
        response(200, query("2027-01-15", "20:00", 4, null));
        assertError(422, "BOOKING_TOO_FAR_AHEAD", query("2027-01-16", "20:00", 4, null));
    }

    @Test
    void groupsBookableTablesByAreaAndAppliesAllBlockingAndOverlapRules() throws Exception {
        long garden = area("T10 Garden", 1, true, false);
        long indoor = area("T10 Indoor", 2, true, false);
        long inactive = area("T10 Inactive", 0, false, false);
        long deleted = area("T10 Deleted", 0, true, true);
        long pending = table(garden, "T10-PENDING", 4, "ACTIVE", false);
        long confirmed = table(garden, "T10-CONFIRMED", 4, "ACTIVE", false);
        long seated = table(garden, "T10-CHECKED", 4, "ACTIVE", false);
        long cancelled = table(garden, "T10-CANCELLED", 4, "ACTIVE", false);
        long completed = table(garden, "T10-COMPLETED", 5, "ACTIVE", false);
        long noShow = table(garden, "T10-NOSHOW", 6, "ACTIVE", false);
        long fits = table(garden, "T10-FIT", 4, "ACTIVE", false);
        long other = table(indoor, "T10-INDOOR", 4, "ACTIVE", false);
        table(garden, "T10-SMALL", 3, "ACTIVE", false);
        table(garden, "T10-DISABLED", 4, "INACTIVE", false);
        table(garden, "T10-ARCHIVED", 4, "ACTIVE", true);
        table(inactive, "T10-UNLISTED", 4, "ACTIVE", false);
        table(deleted, "T10-OLD", 4, "ACTIVE", false);
        String pendingCode = reserve(pending, "PENDING", "18:00", "20:00");
        reserve(confirmed, "CONFIRMED", "18:00", "20:00");
        reserve(seated, "CHECKED_IN", "18:00", "20:00");
        reserve(cancelled, "CANCELLED", "18:00", "20:00");
        reserve(completed, "COMPLETED", "18:00", "20:00");
        reserve(noShow, "NO_SHOW", "18:00", "20:00");
        reserve(fits, "CONFIRMED", "21:30", "23:30");

        JSONObject grouped = response(200, query(SEARCH_DATE, "19:30", 4, null));
        JSONArray groupedTables = grouped.getJSONArray("tables");
        assertEquals(List.of(cancelled, fits, completed, noShow, other), ids(groupedTables));
        assertEquals("T10 Garden", groupedTables.getJSONObject(0).getString("areaName"));
        assertEquals(indoor, groupedTables.getJSONObject(4).getLong("areaId"));
        assertEquals(0, grouped.getJSONArray("alternatives").length());

        assertEquals(List.of(cancelled, fits, completed, noShow), ids(response(200,
                query(SEARCH_DATE, "19:30", 4, garden)).getJSONArray("tables")));
        List<Long> atBoundary = ids(response(200, query(SEARCH_DATE, "20:00", 4, garden)).getJSONArray("tables"));
        assertEquals(List.of(cancelled, seated, confirmed, pending, completed, noShow), atBoundary);

        jdbc.update("update reservations set status = 'CANCELLED' where code = ?", pendingCode);
        assertTrue(ids(response(200, query(SEARCH_DATE, "19:30", 4, garden)).getJSONArray("tables")).contains(pending));
    }

    @Test
    void returnsTwoOneOrZeroValidAlternativesInPriorityOrder() throws Exception {
        long garden = area("T10 Alternatives", 1, true, false);
        long indoor = area("T10 Alternate Indoor", 2, true, false);
        long patio = area("T10 Too Small", 3, true, false);
        long gardenTable = table(garden, "T10-ALT-G", 4, "ACTIVE", false);
        long indoorTable = table(indoor, "T10-ALT-I", 4, "ACTIVE", false);
        table(patio, "T10-ALT-S", 2, "ACTIVE", false);
        String before = reserve(gardenTable, "CONFIRMED", "16:30", "18:30");
        reserve(gardenTable, "PENDING", "20:30", "22:30");
        String search = query(SEARCH_DATE, "19:00", 4, garden);

        JSONObject full = response(200, search);
        assertEquals(0, full.getJSONArray("tables").length());
        JSONArray two = full.getJSONArray("alternatives");
        assertEquals(2, two.length());
        assertAlternative(two.getJSONObject(0), garden, "18:30", "20:30", gardenTable);
        assertAlternative(two.getJSONObject(1), indoor, "19:00", "21:00", indoorTable);
        assertTrue(full.isNull("guidance"));

        reserve(indoorTable, "CONFIRMED", "19:00", "21:00");
        JSONArray one = response(200, search).getJSONArray("alternatives");
        assertEquals(1, one.length());
        assertAlternative(one.getJSONObject(0), garden, "18:30", "20:30", gardenTable);

        JSONArray allAreas = response(200, query(SEARCH_DATE, "19:00", 4, null)).getJSONArray("alternatives");
        assertEquals(1, allAreas.length());
        assertAlternative(allAreas.getJSONObject(0), garden, "18:30", "20:30", gardenTable);

        jdbc.update("update reservations set end_time = ? where code = ?", slot("19:00"), before);
        JSONObject none = response(200, search);
        assertEquals(0, none.getJSONArray("alternatives").length());
        assertTrue(none.getString("guidance").contains("đổi ngày, giờ hoặc khu vực"));
    }

    private long area(String name, int order, boolean active, boolean deleted) {
        jdbc.update("insert into areas (name, sort_order, active, deleted_at) values (?, ?, ?, ?)",
                name, order, active, deleted ? slot("10:00") : null);
        long id = jdbc.queryForObject("select id from areas where name = ?", Long.class, name);
        areas.add(id);
        return id;
    }

    private long table(long area, String code, int capacity, String status, boolean deleted) {
        jdbc.update("""
                insert into dining_tables (area_id, code, capacity, status, deleted_at) values (?, ?, ?, ?, ?)
                """, area, code, capacity, status, deleted ? slot("10:00") : null);
        long id = jdbc.queryForObject("select id from dining_tables where code = ?", Long.class, code);
        tables.add(id);
        return id;
    }

    private String reserve(long table, String status, String start, String end) {
        String code = "RB261217-T%04d".formatted(++reservationNumber);
        jdbc.update("""
                insert into reservations (code, customer_id, table_id, start_time, end_time, party_size,
                    contact_name, contact_phone, source, status, estimated_total, created_at, updated_at)
                values (?, ?, ?, ?, ?, 4, 'Availability fixture', '0901234567', 'WEB', ?, 0,
                    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, code, customerId, table, slot(start), slot(end), status);
        return code;
    }

    private static LocalDateTime slot(String time) {
        return LocalDateTime.parse(SEARCH_DATE + "T" + time);
    }

    private static String query(String date, String time, int partySize, Long areaId) {
        return "date=" + date + "&time=" + time + "&partySize=" + partySize
                + (areaId == null ? "" : "&areaId=" + areaId);
    }

    private JSONObject response(int expected, String parameters) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/availability?" + parameters))
                .GET().build();
        var response = http.send(request, HttpResponse.BodyHandlers.ofString());
        assertEquals(expected, response.statusCode(), response.body());
        return new JSONObject(response.body());
    }

    private void assertError(int status, String code, String parameters) throws Exception {
        assertEquals(code, response(status, parameters).getString("code"));
    }

    private static void assertAlternative(JSONObject option, long area, String start, String end, long table)
            throws Exception {
        assertEquals(area, option.getLong("areaId"));
        assertEquals(SEARCH_DATE + "T" + start + ":00+07:00", option.getString("startTime"));
        assertEquals(SEARCH_DATE + "T" + end + ":00+07:00", option.getString("endTime"));
        assertEquals(List.of(table), ids(option.getJSONArray("tables")));
    }

    private static List<Long> ids(JSONArray rows) throws Exception {
        List<Long> ids = new ArrayList<>();
        for (int index = 0; index < rows.length(); index++) {
            ids.add(rows.getJSONObject(index).getLong("id"));
        }
        return ids;
    }
}
