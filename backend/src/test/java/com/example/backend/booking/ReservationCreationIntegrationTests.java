package com.example.backend.booking;

import com.example.backend.booking.entity.ReservationLog;
import com.example.backend.booking.repository.ReservationLogRepository;
import com.example.backend.iam.security.JwtService;
import jakarta.persistence.EntityManager;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assumptions.assumeTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class ReservationCreationIntegrationTests {

    private static final String PATH = "/api/v1/reservations";
    private static final String DATE = "2026-12-20";
    private static final String SESSION_EMAILS = "'t11-%@example.test'";

    @LocalServerPort
    int port;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    JwtService jwt;

    @Autowired
    TestClock clock;

    @Autowired
    EntityManager entityManager;

    @MockitoSpyBean
    ReservationLogRepository logs;

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10))
            .version(HttpClient.Version.HTTP_1_1).build();
    private long areaId;
    private long categoryId;
    private int sequence;

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry properties) {
        String mysql = System.getenv("RESERVATION_TEST_MYSQL_URL");
        if (mysql == null || mysql.isBlank()) {
            properties.add("spring.datasource.url", () -> "jdbc:h2:mem:reservation-creation");
            properties.add("spring.datasource.username", () -> "sa");
            properties.add("spring.datasource.password", () -> "");
            properties.add("spring.flyway.enabled", () -> false);
            properties.add("spring.jpa.hibernate.ddl-auto", () -> "create-drop");
        } else {
            properties.add("spring.datasource.url", () -> mysql);
            properties.add("spring.datasource.username", () -> System.getenv("RESERVATION_TEST_MYSQL_USER"));
            properties.add("spring.datasource.password", () -> System.getenv("RESERVATION_TEST_MYSQL_PASSWORD"));
        }
    }

    @TestConfiguration
    static class ClockConfig {
        @Bean
        @Primary
        TestClock reservationClock() {
            return new TestClock();
        }
    }

    static class TestClock extends Clock {
        private final AtomicReference<Instant> instant;
        private final ZoneId zone;

        TestClock() {
            this(new AtomicReference<>(Instant.parse("2026-12-16T05:00:00Z")), ZoneOffset.UTC);
        }

        private TestClock(AtomicReference<Instant> instant, ZoneId zone) {
            this.instant = instant;
            this.zone = zone;
        }

        void advance() {
            instant.updateAndGet(current -> current.plus(Duration.ofMinutes(2)));
        }

        @Override
        public ZoneId getZone() {
            return zone;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return new TestClock(instant, zone);
        }

        @Override
        public Instant instant() {
            return instant.get();
        }
    }

    @BeforeAll
    void setupCatalog() {
        jdbc.update("insert into areas (name, sort_order, active) values ('T11 Test Floor', 0, true)");
        areaId = jdbc.queryForObject("select id from areas where name = 'T11 Test Floor'", Long.class);
        jdbc.update("insert into menu_categories (name, sort_order, active) values ('T11 Menu', 0, true)");
        categoryId = jdbc.queryForObject("select id from menu_categories where name = 'T11 Menu'", Long.class);
    }

    @BeforeEach
    void movePastPreviousRateLimitWindow() {
        clock.advance();
    }

    @AfterAll
    void removeOwnFixtures() {
        String users = "select id from users where email like " + SESSION_EMAILS;
        String reservations = "select id from reservations where customer_id in (" + users + ")";
        jdbc.update("delete from reservation_logs where reservation_id in (" + reservations + ")");
        jdbc.update("delete from idempotency_keys where caller_id in (" + users + ")");
        jdbc.update("delete from reservation_items where reservation_id in (" + reservations + ")");
        jdbc.update("delete from reservations where customer_id in (" + users + ")");
        jdbc.update("delete from menu_items where category_id = ?", categoryId);
        jdbc.update("delete from menu_categories where id = ?", categoryId);
        jdbc.update("delete from dining_tables where area_id = ?", areaId);
        jdbc.update("delete from areas where id = ?", areaId);
        jdbc.update("delete from users where email like " + SESSION_EMAILS);
    }

    @Test
    void createsOrderWithNormalizedPhonePriceSnapshotsAndOneCreateLog() throws Exception {
        Actor customer = actor("CUSTOMER");
        long table = table();
        long dish = dish("85000.1250");
        String key = key();
        JSONObject invalidPhone = body(table, "19:00").put("contactPhone", "01234");
        assertError(400, "VALIDATION_ERROR", post(customer, key, invalidPhone));
        assertError(400, "VALIDATION_ERROR", post(customer, key, body(table, "19:00").put("partySize", 4.5)));
        assertError(400, "VALIDATION_ERROR", post(customer, key, body(table, "19:00")
                .put("startTime", DATE + "T12:00:00Z")));
        assertError(422, "OUTSIDE_OPENING_HOURS", post(customer, key, body(table, "20:30")));
        assertError(409, "TABLE_NOT_AVAILABLE", post(customer, key, body(table, "19:00").put("partySize", 9)));
        jdbc.update("update dining_tables set status = 'INACTIVE' where id = ?", table);
        assertError(409, "TABLE_NOT_AVAILABLE", post(customer, key, body(table, "19:00")));
        jdbc.update("update dining_tables set status = 'ACTIVE' where id = ?", table);

        JSONObject payload = body(table, "19:00").put("expectedTotal", new BigDecimal("255000.3750"))
                .put("items", new JSONArray().put(line(dish, 2, "85000.1250").put("note", "Ít cay"))
                        .put(line(dish, 1, "85000.1250").put("note", "Để riêng")));
        var response = post(customer, key, payload);
        JSONObject created = object(201, response);
        long id = created.getLong("id");
        String code = created.getString("code");
        assertTrue(code.matches("RB261220-[A-Z0-9]{5}"));
        assertEquals(PATH + "/" + code, response.headers().firstValue("Location").orElseThrow());
        assertEquals("PENDING", created.getString("status"));
        assertEquals("WEB", created.getString("source"));
        assertEquals("0901234567", created.getString("contactPhone"));
        assertEquals(DATE + "T19:00:00+07:00", created.getString("startTime"));
        assertEquals(DATE + "T21:00:00+07:00", created.getString("endTime"));
        assertEquals(0, new BigDecimal("255000.3750").compareTo(new BigDecimal(created.getString("estimatedTotal"))));
        assertEquals("255000.3750", created.getString("estimatedTotalExact"));

        JSONArray rows = created.getJSONArray("items");
        assertEquals(1, rows.length());
        assertEquals(3, rows.getJSONObject(0).getInt("quantity"));
        assertEquals("85000.1250", rows.getJSONObject(0).getString("unitPriceExact"));
        assertEquals("255000.3750", rows.getJSONObject(0).getString("lineTotalExact"));
        assertEquals("Ít cay\nĐể riêng", rows.getJSONObject(0).getString("note"));
        assertEquals(1, count("select count(*) from reservation_items where reservation_id = ?", id));
        assertEquals(1, count("""
                select count(*) from reservation_logs where reservation_id = ? and actor_id = ? and action = 'CREATE'
                and actor_role = 'CUSTOMER' and old_status is null and new_status = 'PENDING' and new_table_id = ?
                """, id, customer.id(), table));
        assertEquals(1, count("select count(*) from idempotency_keys where caller_id = ?", customer.id()));

        jdbc.update("update menu_items set price = 95000, name_vi = 'T11 updated name' where id = ?", dish);
        JSONObject detail = object(200, get(customer, "/" + code));
        assertEquals(rows.getJSONObject(0).getString("itemName"), detail.getJSONArray("items").getJSONObject(0).getString("itemName"));
        assertEquals(0, new BigDecimal("85000.1250").compareTo(
                new BigDecimal(detail.getJSONArray("items").getJSONObject(0).getString("unitPrice"))));
    }

    @Test
    void rejectsStaleLinePricesEvenWithEqualTotalAndRejectsUnavailableItems() throws Exception {
        Actor customer = actor("CUSTOMER");
        long table = table();
        long first = dish("90000");
        long second = dish("80000");
        String key = key();
        JSONObject payload = body(table, "19:00").put("expectedTotal", 170000)
                .put("items", new JSONArray().put(line(first, 1, "85000")).put(line(second, 1, "85000")));
        JSONObject changed = object(409, post(customer, key, payload));
        assertEquals("PRICE_CHANGED", changed.getString("code"));
        JSONObject details = changed.getJSONObject("details");
        assertEquals(2, details.getJSONArray("items").length());
        assertEquals(170000, details.getLong("currentTotal"));

        jdbc.update("update menu_items set availability = 'SOLD_OUT' where id = ?", first);
        assertError(422, "MENU_ITEM_SOLD_OUT", post(customer, key, payload));
        jdbc.update("update menu_items set visible = false where id = ?", first);
        assertError(422, "MENU_ITEM_UNAVAILABLE", post(customer, key, payload));
        assertError(400, "VALIDATION_ERROR", post(customer, key, body(table, "19:00").put("expectedTotal", 1)
                .put("items", new JSONArray().put(line(second, 50, "80000")).put(line(second, 1, "80000")))));
        assertEquals(0, orders(customer));
        assertEquals(0, count("select count(*) from idempotency_keys where caller_id = ?", customer.id()));

        JSONObject corrected = body(table, "19:00");
        assertEquals(0, object(201, post(customer, key, corrected)).getLong("estimatedTotal"));
    }

    @Test
    void restrictsItemEditsToTheOwnerBeforeTheDeadlineInEditableStatuses() throws Exception {
        Actor owner = actor("CUSTOMER");
        Actor other = actor("CUSTOMER");
        Actor staff = actor("RECEPTIONIST");
        long id = object(201, post(owner, key(), body(table(), "19:00"))).getLong("id");
        JSONObject empty = edit(new JSONArray(), 0);
        assertError(401, "AUTH_REQUIRED", putItems(null, id, empty));
        assertError(403, "ACCESS_DENIED", putItems(staff, id, empty));
        assertError(404, "RESERVATION_NOT_FOUND", putItems(other, id, empty));
        assertError(404, "RESERVATION_NOT_FOUND", putItems(owner, Long.MAX_VALUE, empty));

        LocalDateTime now = LocalDateTime.ofInstant(clock.instant(), ZoneOffset.ofHours(7));
        setOrderStart(id, now.plusMinutes(120));
        assertEquals("PENDING", object(200, putItems(owner, id, empty)).getString("status"));
        jdbc.update("update reservations set status = 'CONFIRMED' where id = ?", id);
        assertEquals("CONFIRMED", object(200, putItems(owner, id, empty)).getString("status"));
        setOrderStart(id, now.plusMinutes(120).minusNanos(1_000));
        assertError(422, "ITEMS_EDIT_DEADLINE_PASSED", putItems(owner, id, empty));
        setOrderStart(id, now.plusMinutes(119));
        assertError(422, "ITEMS_EDIT_DEADLINE_PASSED", putItems(owner, id, empty));
        setOrderStart(id, now.plusMinutes(120));
        jdbc.update("update reservations set status = 'CANCELLED' where id = ?", id);
        assertError(409, "INVALID_STATUS_TRANSITION", putItems(owner, id, empty));
        assertEquals(2, itemUpdateLogs(id));
    }

    @Test
    void requiresReconfirmationOfEachChangedPriceEvenWhenTheTotalStaysTheSame() throws Exception {
        Actor owner = actor("CUSTOMER");
        JSONObject created = object(201, post(owner, key(), body(table(), "19:00")));
        long id = created.getLong("id");
        long first = dish("60000");
        long second = dish("90000");
        JSONObject stale = edit(new JSONArray().put(line(first, 1, "50000")).put(line(second, 1, "100000")), 150000);
        JSONObject conflict = object(409, putItems(owner, id, stale));
        assertEquals("PRICE_CHANGED", conflict.getString("code"));
        JSONObject details = conflict.getJSONObject("details");
        assertEquals(150000, details.getLong("expectedTotal"));
        assertEquals(150000, details.getLong("currentTotal"));
        assertEquals(0, new BigDecimal(details.getString("currentTotalExact")).compareTo(new BigDecimal("150000")));
        assertEquals("150000", details.getString("expectedTotalExact"));
        JSONArray changed = details.getJSONArray("items");
        assertEquals(2, changed.length());
        assertPriceChange(changed.getJSONObject(0), first, 50000, 60000);
        assertPriceChange(changed.getJSONObject(1), second, 100000, 90000);
        assertEquals(0, itemUpdateLogs(id));
        assertEquals(0, object(200, get(owner, "/" + created.getString("code"))).getLong("estimatedTotal"));

        JSONArray current = new JSONArray().put(line(first, 1, "60000")).put(line(second, 1, "90000"));
        JSONObject totalOnly = object(409, putItems(owner, id, edit(current, 150001)));
        assertEquals("PRICE_CHANGED", totalOnly.getString("code"));
        assertEquals(0, totalOnly.getJSONObject("details").getJSONArray("items").length());
        assertEquals(150000, object(200, putItems(owner, id, edit(current, 150000))).getLong("estimatedTotal"));
        assertEquals(1, itemUpdateLogs(id));
    }

    @Test
    void keepsSnapshotsAndOnlyUsesTheCurrentPriceWhenReaddingARemovedItem() throws Exception {
        Actor owner = actor("CUSTOMER");
        long dish = dish("85000");
        JSONObject created = object(201, post(owner, key(), body(table(), "19:00")
                .put("items", new JSONArray().put(line(dish, 2, "85000"))).put("expectedTotal", 170000)));
        long id = created.getLong("id");
        String code = created.getString("code");
        String oldName = created.getJSONArray("items").getJSONObject(0).getString("itemName");
        long rowId = jdbc.queryForObject("select id from reservation_items where reservation_id = ?", Long.class, id);
        jdbc.update("update menu_items set price = 95000, name_vi = 'T13 New Name' where id = ?", dish);
        assertEquals(170000, object(200, get(owner, "/" + code)).getLong("estimatedTotal"));
        JSONObject latest = object(201, post(actor("CUSTOMER"), key(), body(table(), "19:00")
                .put("items", new JSONArray().put(line(dish, 2, "95000"))).put("expectedTotal", 190000)));
        assertEquals(190000, latest.getLong("estimatedTotal"));
        assertEquals("T13 New Name", latest.getJSONArray("items").getJSONObject(0).getString("itemName"));
        assertEquals(255000, object(200, putItems(owner, id,
                edit(new JSONArray().put(line(dish, 3, "85000")), 255000))).getLong("estimatedTotal"));

        jdbc.update("update menu_items set availability = 'SOLD_OUT' where id = ?", dish);
        assertError(422, "MENU_ITEM_SOLD_OUT", putItems(owner, id, edit(new JSONArray().put(line(dish, 4, "85000")), 340000)));
        JSONObject kept = object(200, putItems(owner, id, edit(new JSONArray().put(line(dish, 3, "85000")), 255000)));
        assertEquals(oldName, kept.getJSONArray("items").getJSONObject(0).getString("itemName"));

        jdbc.update("update menu_items set visible = false where id = ?", dish);
        assertError(422, "MENU_ITEM_UNAVAILABLE", putItems(owner, id, edit(new JSONArray().put(line(dish, 4, "85000")), 340000)));
        jdbc.update("update menu_items set deleted_at = CURRENT_TIMESTAMP where id = ?", dish);
        JSONObject reduced = object(200, putItems(owner, id,
                edit(new JSONArray().put(line(dish, 2, "85000").put("note", "Ít cay")), 170000)));
        assertEquals(oldName, reduced.getJSONArray("items").getJSONObject(0).getString("itemName"));
        assertEquals(85000, reduced.getJSONArray("items").getJSONObject(0).getLong("unitPrice"));
        assertEquals("Ít cay", reduced.getJSONArray("items").getJSONObject(0).getString("note"));
        assertEquals(rowId, jdbc.queryForObject("select id from reservation_items where reservation_id = ?", Long.class, id));

        JSONObject cleared = object(200, putItems(owner, id, edit(new JSONArray(), 0)));
        assertEquals(0, cleared.getJSONArray("items").length());
        assertEquals(0, cleared.getLong("estimatedTotal"));
        assertError(422, "MENU_ITEM_UNAVAILABLE", putItems(owner, id, edit(new JSONArray().put(line(dish, 1, "85000")), 85000)));
        jdbc.update("update menu_items set deleted_at = null, visible = true, availability = 'AVAILABLE' where id = ?", dish);
        assertError(409, "PRICE_CHANGED", putItems(owner, id, edit(new JSONArray().put(line(dish, 1, "85000")), 85000)));
        JSONObject readded = object(200, putItems(owner, id, edit(new JSONArray().put(line(dish, 1, "95000")), 95000)));
        assertEquals("T13 New Name", readded.getJSONArray("items").getJSONObject(0).getString("itemName"));
        assertEquals(95000, readded.getJSONArray("items").getJSONObject(0).getLong("lineTotal"));
        assertEquals(5, itemUpdateLogs(id));
        assertEquals(5, count("""
                select count(*) from reservation_logs where reservation_id = ? and action = 'UPDATE_ITEMS'
                and actor_id = ? and actor_role = 'CUSTOMER' and old_status = 'PENDING' and new_status = 'PENDING'
                and previous_table_id = new_table_id
                """, id, owner.id()));
    }

    @Test
    void validatesACompleteReplacementAndAppliesLimitsAfterMergingDuplicateItems() throws Exception {
        Actor owner = actor("CUSTOMER");
        long id = object(201, post(owner, key(), body(table(), "19:00"))).getLong("id");
        long first = dish("1000");
        JSONArray tooManyItems = new JSONArray().put(line(first, 1, "1000"));
        for (int i = 0; i < 30; i++) {
            tooManyItems.put(line(dish("1000"), 1, "1000"));
        }
        assertError(400, "VALIDATION_ERROR", putItems(owner, id, edit(tooManyItems, 31000)));
        assertError(400, "VALIDATION_ERROR", putItems(owner, id, new JSONObject().put("expectedTotal", 0)));
        assertError(400, "VALIDATION_ERROR", putItems(owner, id, new JSONObject().put("items", new JSONArray())));
        assertError(400, "VALIDATION_ERROR", putItems(owner, id,
                edit(new JSONArray().put(line(first, 0, "1000")), 0)));
        assertError(400, "VALIDATION_ERROR", putItems(owner, id,
                edit(new JSONArray().put(line(first, 50, "1000")).put(line(first, 1, "1000")), 51000)));
        assertError(400, "VALIDATION_ERROR", putItems(owner, id,
                edit(new JSONArray().put(line(first, 1, "1000").put("note", "a".repeat(256))), 1000)));
        assertError(400, "VALIDATION_ERROR", putItems(owner, id, edit(new JSONArray()
                .put(line(first, 1, "1000").put("note", "a".repeat(128)))
                .put(line(first, 1, "1000").put("note", "b".repeat(127))), 2000)));
        assertEquals(0, itemUpdateLogs(id));

        JSONObject saved = object(200, putItems(owner, id, edit(new JSONArray()
                .put(line(first, 49, "1000").put("note", "a".repeat(128)))
                .put(line(first, 1, "1000").put("note", "b".repeat(126))), 50000)));
        JSONArray rows = saved.getJSONArray("items");
        assertEquals(1, rows.length());
        assertEquals(50, rows.getJSONObject(0).getInt("quantity"));
        assertEquals(255, rows.getJSONObject(0).getString("note").length());
        assertEquals(50000, rows.getJSONObject(0).getLong("lineTotal"));
        assertEquals(1, itemUpdateLogs(id));
    }

    @Test
    void serializesConcurrentReplacementsForTheSameReservation() throws Exception {
        Actor owner = actor("CUSTOMER");
        JSONObject created = object(201, post(owner, key(), body(table(), "19:00")));
        long id = created.getLong("id");
        long dish = dish("85000");
        var first = putItemsRequest(owner, id, edit(new JSONArray().put(line(dish, 1, "85000")), 85000));
        var second = putItemsRequest(owner, id, edit(new JSONArray().put(line(dish, 2, "85000")), 170000));

        var responses = race(first, second);
        assertEquals(85000, object(200, responses.get(0)).getLong("estimatedTotal"));
        assertEquals(170000, object(200, responses.get(1)).getLong("estimatedTotal"));
        var persisted = object(200, get(owner, "/" + created.getString("code")));
        assertEquals(1, persisted.getJSONArray("items").length());
        assertEquals(persisted.getLong("estimatedTotal"), persisted.getJSONArray("items").getJSONObject(0).getLong("lineTotal"));
        assertEquals(2, itemUpdateLogs(id));
    }

    @Test
    void replaysConcurrentRequestsAndRejectsAReusedKeyWithDifferentContents() throws Exception {
        Actor customer = actor("CUSTOMER");
        long table = table();
        String key = key();
        JSONObject payload = body(table, "19:00");
        assertError(400, "VALIDATION_ERROR", post(customer, null, payload));
        assertError(400, "VALIDATION_ERROR", post(customer, "6ba7b810-9dad-11d1-80b4-00c04fd430c8", payload));

        var pair = race(postRequest(customer, key, payload), postRequest(customer, key, payload));
        assertEquals(List.of(200, 201), statuses(pair));
        assertEquals(pair.get(0).body(), pair.get(1).body());
        JSONObject created = new JSONObject(pair.get(0).body());
        long id = created.getLong("id");
        jdbc.update("update reservations set status = 'CONFIRMED' where id = ?", id);
        jdbc.update("update dining_tables set status = 'INACTIVE' where id = ?", table);
        var replay = post(customer, key.toUpperCase(Locale.ROOT), payload);
        assertEquals(200, replay.statusCode(), replay.body());
        assertEquals(pair.get(0).body(), replay.body());
        assertError(409, "IDEMPOTENCY_KEY_REUSED", post(customer, key, body(table, "19:00").put("partySize", 3)));
        assertEquals(1, orders(customer));
        assertEquals(1, count("select count(*) from reservation_logs where reservation_id = ?", id));

        Actor other = actor("CUSTOMER");
        object(201, post(other, key, body(table(), "19:00")));
        assertEquals(1, orders(other));
    }

    @Test
    void allowsOnlyOnePayloadToClaimAnIdempotencyKeyUnderConcurrentRequests() throws Exception {
        Actor owner = actor("CUSTOMER");
        long table = table();
        String key = key();
        JSONObject first = body(table, "19:00").put("note", "First payload");
        JSONObject second = body(table, "19:00").put("note", "Second payload");

        var responses = race(postRequest(owner, key, first), postRequest(owner, key, second));
        assertEquals(List.of(201, 409), statuses(responses));
        assertError(409, "IDEMPOTENCY_KEY_REUSED", byStatus(responses, 409));
        JSONObject winner = object(201, byStatus(responses, 201));
        JSONObject winnerPayload = responses.get(0).statusCode() == 201 ? first : second;
        assertEquals(winnerPayload.getString("note"), winner.getString("note"));
        var replay = post(owner, key, winnerPayload);
        assertEquals(200, replay.statusCode(), replay.body());
        assertEquals(byStatus(responses, 201).body(), replay.body());
        assertEquals(1, orders(owner));
        assertEquals(1, count("select count(*) from idempotency_keys where caller_id = ?", owner.id()));
        assertEquals(1, count("select count(*) from reservation_logs where reservation_id = ?", winner.getLong("id")));
    }

    @Test
    void enforcesOverlapAndFutureQuotaForConcurrentRequestsFromTheSameCustomer() throws Exception {
        Actor customer = actor("CUSTOMER");
        var overlapping = race(postRequest(customer, key(), body(table(), "18:00")),
                postRequest(customer, key(), body(table(), "18:30")));
        assertEquals(List.of(201, 422), statuses(overlapping));
        assertError(422, "CUSTOMER_OVERLAPPING_RESERVATION", byStatus(overlapping, 422));
        assertEquals(1, orders(customer));

        Actor limited = actor("CUSTOMER");
        object(201, post(limited, key(), body(table(), "10:00")));
        object(201, post(limited, key(), body(table(), "12:00")));
        var quota = race(postRequest(limited, key(), body(table(), "14:00")),
                postRequest(limited, key(), body(table(), "16:00")));
        assertEquals(List.of(201, 422), statuses(quota));
        assertError(422, "ACTIVE_RESERVATION_LIMIT", byStatus(quota, 422));
        assertEquals(3, orders(limited));
        assertError(422, "ACTIVE_RESERVATION_LIMIT", post(limited, key(), body(table(), "20:00")));
    }

    @Test
    void permitsOnlyOneWinnerInFiftySameTableRacesAndAnOffsetRace() throws Exception {
        var codes = new HashSet<String>();
        for (int number = 0; number < 51; number++) {
            Actor first = actor("CUSTOMER");
            Actor second = actor("CUSTOMER");
            long table = table();
            String secondTime = number == 50 ? "19:30" : "19:00";
            var pair = race(postRequest(first, key(), body(table, "19:00")),
                    postRequest(second, key(), body(table, secondTime)));
            assertEquals(List.of(201, 409), statuses(pair), "Database race pair " + number);
            assertError(409, "TABLE_ALREADY_BOOKED", byStatus(pair, 409));
            assertEquals(1, count("select count(*) from reservations where table_id = ?", table));
            var winner = object(201, byStatus(pair, 201));
            assertTrue(codes.add(winner.getString("code")), "Every winner must have a distinct reservation code");
            assertEquals(1, count("select count(*) from reservation_logs where reservation_id = ? and action = 'CREATE'",
                    winner.getLong("id")));
            Actor loser = pair.get(0).statusCode() == 409 ? first : second;
            assertEquals(0, orders(loser));
            assertEquals(0, count("select count(*) from idempotency_keys where caller_id = ?", loser.id()));
        }
    }

    @Test
    void paginatesOwnOrdersAndAllowsOnlyOwnerOrStaffToReadByCode() throws Exception {
        Actor owner = actor("CUSTOMER");
        Actor other = actor("CUSTOMER");
        Actor staff = actor("RECEPTIONIST");
        long table = table();
        for (int i = 0; i < 21; i++) {
            historicOrder(owner, table, "CANCELLED");
        }
        String confirmed = historicOrder(owner, table, "CONFIRMED");
        String privateCode = historicOrder(other, table, "CANCELLED");

        JSONObject first = object(200, get(owner, "/me?status=CANCELLED"));
        assertEquals(20, first.getJSONArray("items").length());
        assertEquals(21, first.getInt("totalElements"));
        assertEquals(2, first.getInt("totalPages"));
        JSONObject second = object(200, get(owner, "/me?status=CANCELLED&page=1"));
        assertEquals(1, second.getJSONArray("items").length());
        assertEquals(1, second.getInt("page"));
        assertEquals(22, object(200, get(owner, "/me")).getInt("totalElements"));
        assertEquals(confirmed, object(200, get(owner, "/" + confirmed)).getString("code"));
        assertEquals(privateCode, object(200, get(staff, "/" + privateCode)).getString("code"));
        assertError(404, "RESERVATION_NOT_FOUND", get(owner, "/" + privateCode));
        assertError(404, "RESERVATION_NOT_FOUND", get(owner, "/MISSING"));
        assertError(400, "VALIDATION_ERROR", get(owner, "/me?page=-1"));
        assertError(401, "AUTH_REQUIRED", get(null, "/" + confirmed));
        assertError(403, "ACCESS_DENIED", post(staff, key(), body(table, "19:00")));
    }

    @Test
    void rollsBackOrderItemsAndKeyWhenCreateLogFails() throws Exception {
        Actor customer = actor("CUSTOMER");
        long table = table();
        long dish = dish("85000");
        String key = key();
        JSONObject payload = body(table, "18:00").put("expectedTotal", 85000)
                .put("items", new JSONArray().put(line(dish, 1, "85000")));
        doThrow(new DataIntegrityViolationException("Test failure inserting CREATE log"))
                .when(logs).save(any(ReservationLog.class));

        assertError(500, "INTERNAL_ERROR", post(customer, key, payload));
        assertEquals(0, orders(customer));
        assertEquals(0, count("select count(*) from reservation_items where menu_item_id = ?", dish));
        assertEquals(0, count("select count(*) from reservation_logs where actor_id = ?", customer.id()));
        assertEquals(0, count("select count(*) from idempotency_keys where caller_id = ?", customer.id()));
        reset(logs);

        JSONObject retried = object(201, post(customer, key, payload));
        var replay = post(customer, key, payload);
        assertEquals(retried.getString("code"), object(200, replay).getString("code"));
        assertEquals(1, orders(customer));
        assertEquals(1, count("select count(*) from reservation_items where menu_item_id = ?", dish));
        assertEquals(1, count("select count(*) from reservation_logs where actor_id = ? and action = 'CREATE'",
                customer.id()));
        assertEquals(1, count("select count(*) from idempotency_keys where caller_id = ?", customer.id()));
    }

    @Test
    void rollsBackFlushedItemReplacementAndTotalWhenUpdateLogFails() throws Exception {
        Actor owner = actor("CUSTOMER");
        long retained = dish("85000");
        long removed = dish("45000");
        long added = dish("60000");
        JSONObject created = object(201, post(owner, key(), body(table(), "19:00")
                .put("items", new JSONArray().put(line(retained, 2, "85000").put("note", "Before"))
                        .put(line(removed, 1, "45000")))
                .put("expectedTotal", 215000)));
        long id = created.getLong("id");
        String code = created.getString("code");
        var before = storedReservation(id);
        var originalLog = jdbc.queryForMap("select * from reservation_logs where reservation_id = ?", id);
        JSONObject replacement = edit(new JSONArray().put(line(retained, 1, "85000").put("note", "After"))
                .put(line(added, 2, "60000")), 205000);

        clock.advance();
        var flushed = new AtomicReference<StoredReservation>();
        doAnswer(invocation -> {
            entityManager.flush();
            flushed.set(storedReservation(id));
            throw new DataIntegrityViolationException("Test failure inserting UPDATE_ITEMS log");
        }).when(logs).save(any(ReservationLog.class));

        assertError(500, "INTERNAL_ERROR", putItems(owner, id, replacement));
        assertNotNull(flushed.get(), "The changed rows must reach the database before the simulated log error");
        assertEquals(205000, flushed.get().total().intValueExact());
        assertTrue(flushed.get().updatedAt().isAfter(before.updatedAt()));
        assertEquals(List.of(retained, added), flushed.get().items().stream().map(StoredItem::menuItemId).toList());
        assertEquals(1, flushed.get().items().get(0).quantity());
        assertEquals("After", flushed.get().items().get(0).note());
        assertEquals(before, storedReservation(id));
        assertEquals(originalLog, jdbc.queryForMap("select * from reservation_logs where reservation_id = ?", id));

        JSONObject unchanged = object(200, get(owner, "/" + code));
        assertEquals(215000, unchanged.getLong("estimatedTotal"));
        assertEquals("Before", unchanged.getJSONArray("items").getJSONObject(0).getString("note"));
        reset(logs);

        JSONObject saved = object(200, putItems(owner, id, replacement));
        assertEquals(205000, saved.getLong("estimatedTotal"));
        assertEquals(flushed.get().items().get(0), storedReservation(id).items().get(0));
        assertEquals(List.of(retained, added), storedReservation(id).items().stream().map(StoredItem::menuItemId).toList());
        assertEquals(1, itemUpdateLogs(id));
    }

    @Test
    void flywayEnforcesUniqueBookingKeysAndRejectsOrphanReferences() throws Exception {
        String mysql = System.getenv("RESERVATION_TEST_MYSQL_URL");
        assumeTrue(mysql != null && !mysql.isBlank(), "Requires the MySQL schema built by Flyway");
        Actor owner = actor("CUSTOMER");
        long table = table();
        long dish = dish("85000");
        JSONObject withItems = object(201, post(owner, key(), body(table, "17:00")
                .put("items", new JSONArray().put(line(dish, 1, "85000"))).put("expectedTotal", 85000)));
        JSONObject withoutItems = object(201, post(owner, key(), body(table, "19:00")));
        long id = withItems.getLong("id");
        long emptyId = withoutItems.getLong("id");
        String tableCode = jdbc.queryForObject("select code from dining_tables where id = ?", String.class, table);
        var before = storedReservation(id);

        assertThrows(DuplicateKeyException.class, () -> jdbc.update(
                "update reservations set code = ? where id = ?", withItems.getString("code"), emptyId));
        assertThrows(DuplicateKeyException.class, () -> jdbc.update(
                "insert into dining_tables (area_id, code, capacity, status) values (?, ?, 8, 'ACTIVE')",
                areaId, tableCode));
        assertThrows(DuplicateKeyException.class, () -> jdbc.update("""
                insert into reservation_items (reservation_id, menu_item_id, item_name, unit_price, quantity, line_total)
                values (?, ?, 'Duplicate line', 85000, 1, 85000)
                """, id, dish));

        long absent = Long.MAX_VALUE;
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(
                "update reservations set table_id = ? where id = ?", absent, id));
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(
                "update reservations set customer_id = ? where id = ?", absent, id));
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(
                "update dining_tables set area_id = ? where id = ?", absent, table));
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(
                "update reservation_items set menu_item_id = ? where reservation_id = ?", absent, id));
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(
                "update reservation_items set reservation_id = ? where reservation_id = ?", absent, id));
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(
                "update reservation_logs set reservation_id = ? where reservation_id = ?", absent, id));

        assertEquals(before, storedReservation(id));
        assertEquals(1, count("select count(*) from reservations where id = ? and customer_id = ? and table_id = ?",
                id, owner.id(), table));
        assertEquals(0, storedReservation(emptyId).items().size());
        assertEquals(0, storedReservation(emptyId).total().signum());
        assertEquals(2, count("""
                select count(*) from reservation_logs
                where reservation_id in (?, ?) and actor_id = ? and action = 'CREATE'
                """, id, emptyId, owner.id()));
    }

    @Test
    void appendsAnAuthenticatedTimestampedLogAndExposesNoLogMutation() throws Exception {
        Actor owner = actor("CUSTOMER");
        Actor staff = actor("RECEPTIONIST");
        long table = table();
        JSONObject order = object(201, post(owner, key(), body(table, "19:00")));
        long id = order.getLong("id");
        var create = jdbc.queryForMap("select * from reservation_logs where reservation_id = ?", id);
        assertEquals(1, count("""
                select count(*) from reservation_logs l join reservations r on l.reservation_id = r.id
                where r.id = ? and l.action = 'CREATE' and l.actor_id = r.customer_id and l.actor_role = 'CUSTOMER'
                and l.created_at = r.created_at and l.old_status is null
                and l.new_status = 'PENDING' and r.status = 'PENDING'
                and l.previous_table_id is null and l.new_table_id = r.table_id and l.reason is null
                """, id));

        clock.advance();
        LocalDateTime editedAt = LocalDateTime.ofInstant(clock.instant(), ZoneOffset.ofHours(7));
        long dish = dish("85000");
        object(200, putItems(owner, id, edit(new JSONArray().put(line(dish, 1, "85000")), 85000)));
        String history = "select * from reservation_logs where reservation_id = ? order by id";
        var logsBeforeAttempts = jdbc.queryForList(history, id);
        assertEquals(2, logsBeforeAttempts.size());
        assertEquals(create, logsBeforeAttempts.get(0));
        assertEquals(1, count("""
                select count(*) from reservation_logs where reservation_id = ? and actor_id = ?
                and actor_role = 'CUSTOMER' and action = 'UPDATE_ITEMS' and created_at = ?
                and old_status = 'PENDING' and new_status = 'PENDING'
                and previous_table_id = ? and new_table_id = ? and reason is null
                """, id, owner.id(), editedAt, table, table));

        long logId = ((Number) logsBeforeAttempts.get(1).get("id")).longValue();
        String url = "http://localhost:" + port + "/api/v1/staff/reservations/" + id + "/logs/" + logId;
        var changeLog = HttpRequest.newBuilder(URI.create(url)).header("Authorization", "Bearer " + staff.token())
                .header("Content-Type", "application/json")
                .PUT(HttpRequest.BodyPublishers.ofString("{\"action\":\"CREATE\"}")).build();
        var deleteLog = HttpRequest.newBuilder(URI.create(url)).header("Authorization", "Bearer " + staff.token())
                .DELETE().build();
        var customerDelete = HttpRequest.newBuilder(URI.create(url))
                .header("Authorization", "Bearer " + owner.token()).DELETE().build();
        assertEquals(404, http.send(changeLog, HttpResponse.BodyHandlers.ofString()).statusCode());
        assertEquals(404, http.send(deleteLog, HttpResponse.BodyHandlers.ofString()).statusCode());
        assertError(403, "ACCESS_DENIED", http.send(customerDelete, HttpResponse.BodyHandlers.ofString()));
        assertEquals(logsBeforeAttempts, jdbc.queryForList(history, id));
    }

    private Actor actor(String role) {
        String email = "t11-" + ++sequence + "@example.test";
        jdbc.update("""
                insert into users (email, password_hash, full_name, phone, preferred_language, role, status,
                                   created_at, updated_at)
                values (?, '!', 'Booking Test', '0901234567', 'vi', ?, 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, email, role);
        long id = jdbc.queryForObject("select id from users where email = ?", Long.class, email);
        return new Actor(id, jwt.issue(id));
    }

    private long table() {
        String code = "T11-" + ++sequence;
        jdbc.update("insert into dining_tables (area_id, code, capacity, status) values (?, ?, 8, 'ACTIVE')",
                areaId, code);
        return jdbc.queryForObject("select id from dining_tables where code = ?", Long.class, code);
    }

    private long dish(String price) {
        String name = "T11 Dish " + ++sequence;
        jdbc.update("""
                insert into menu_items (category_id, name_vi, price, spicy_level, serving_size, vegetarian,
                    allergens_declared, availability, visible)
                values (?, ?, ?, 0, 1, false, false, 'AVAILABLE', true)
                """, categoryId, name, new BigDecimal(price));
        return jdbc.queryForObject("select id from menu_items where name_vi = ? and category_id = ?",
                Long.class, name, categoryId);
    }

    private String historicOrder(Actor owner, long table, String status) {
        String code = "RB261216-H%04d".formatted(++sequence);
        LocalDateTime start = LocalDateTime.parse("2026-12-15T19:00");
        jdbc.update("""
                insert into reservations (code, customer_id, table_id, start_time, end_time, party_size, contact_name,
                    contact_phone, source, status, estimated_total, created_at, updated_at)
                values (?, ?, ?, ?, ?, 4, 'Historical fixture', '0901234567', 'WEB', ?, 0,
                    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, code, owner.id(), table, start, start.plusHours(2), status);
        return code;
    }

    private int orders(Actor actor) {
        return count("select count(*) from reservations where customer_id = ?", actor.id());
    }

    private int count(String sql, Object... args) {
        return jdbc.queryForObject(sql, Integer.class, args);
    }

    private int itemUpdateLogs(long reservationId) {
        return count("select count(*) from reservation_logs where reservation_id = ? and action = 'UPDATE_ITEMS'", reservationId);
    }

    private StoredReservation storedReservation(long id) {
        var items = jdbc.query("""
                select id, menu_item_id, item_name, unit_price, quantity, note, line_total
                from reservation_items where reservation_id = ? order by id
                """, (row, index) -> new StoredItem(
                row.getLong("id"), row.getLong("menu_item_id"), row.getString("item_name"),
                row.getBigDecimal("unit_price"), row.getInt("quantity"), row.getString("note"),
                row.getBigDecimal("line_total")), id);
        return jdbc.queryForObject("select estimated_total, updated_at from reservations where id = ?",
                (row, index) -> new StoredReservation(row.getBigDecimal("estimated_total"),
                        row.getObject("updated_at", LocalDateTime.class), items), id);
    }

    private void setOrderStart(long reservationId, LocalDateTime start) {
        jdbc.update("update reservations set start_time = ?, end_time = ? where id = ?",
                start, start.plusHours(2), reservationId);
    }

    private static void assertPriceChange(JSONObject change, long dish, int expected, int current) throws Exception {
        assertEquals(dish, change.getLong("menuItemId"));
        assertEquals(expected, change.getInt("expectedUnitPrice"));
        assertEquals(current, change.getInt("currentUnitPrice"));
        assertEquals(0, new BigDecimal(change.getString("expectedUnitPriceExact")).compareTo(BigDecimal.valueOf(expected)));
        assertEquals(0, new BigDecimal(change.getString("currentUnitPriceExact")).compareTo(BigDecimal.valueOf(current)));
    }

    private static JSONObject edit(JSONArray items, int total) throws Exception {
        return new JSONObject().put("items", items).put("expectedTotal", total);
    }

    private static JSONObject body(long table, String time) throws Exception {
        return new JSONObject().put("tableId", table).put("startTime", DATE + "T" + time + ":00+07:00")
                .put("partySize", 4).put("contactName", "Booking Test").put("contactPhone", "+84901234567");
    }

    private static JSONObject line(long id, int quantity, String price) throws Exception {
        return new JSONObject().put("menuItemId", id).put("quantity", quantity)
                .put("expectedUnitPrice", new BigDecimal(price));
    }

    private static String key() {
        return UUID.randomUUID().toString();
    }

    private HttpRequest postRequest(Actor actor, String key, JSONObject payload) {
        var request = request(actor, "").header("Content-Type", "application/json");
        if (key != null) {
            request.header("Idempotency-Key", key);
        }
        return request.POST(HttpRequest.BodyPublishers.ofString(payload.toString())).build();
    }

    private HttpResponse<String> post(Actor actor, String key, JSONObject payload) throws Exception {
        return http.send(postRequest(actor, key, payload), HttpResponse.BodyHandlers.ofString());
    }

    private HttpRequest putItemsRequest(Actor actor, long id, JSONObject payload) {
        return request(actor, "/" + id + "/items").header("Content-Type", "application/json")
                .PUT(HttpRequest.BodyPublishers.ofString(payload.toString())).build();
    }

    private HttpResponse<String> putItems(Actor actor, long id, JSONObject payload) throws Exception {
        return http.send(putItemsRequest(actor, id, payload), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> get(Actor actor, String suffix) throws Exception {
        return http.send(request(actor, suffix).GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpRequest.Builder request(Actor actor, String suffix) {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + PATH + suffix))
                .timeout(Duration.ofSeconds(15));
        return actor == null ? request : request.header("Authorization", "Bearer " + actor.token());
    }

    private List<HttpResponse<String>> race(HttpRequest first, HttpRequest second) throws Exception {
        var a = http.sendAsync(first, HttpResponse.BodyHandlers.ofString());
        var b = http.sendAsync(second, HttpResponse.BodyHandlers.ofString());
        CompletableFuture.allOf(a, b).get(20, TimeUnit.SECONDS);
        return List.of(a.join(), b.join());
    }

    private static List<Integer> statuses(List<HttpResponse<String>> responses) {
        return responses.stream().map(HttpResponse::statusCode).sorted().toList();
    }

    private static HttpResponse<String> byStatus(List<HttpResponse<String>> responses, int status) {
        return responses.stream().filter(response -> response.statusCode() == status).findFirst().orElseThrow();
    }

    private static JSONObject object(int status, HttpResponse<String> response) throws Exception {
        assertEquals(status, response.statusCode(), response.body());
        return new JSONObject(response.body());
    }

    private static void assertError(int status, String code, HttpResponse<String> response) throws Exception {
        assertEquals(code, object(status, response).getString("code"));
    }

    private record Actor(long id, String token) {}

    private record StoredReservation(BigDecimal total, LocalDateTime updatedAt, List<StoredItem> items) {}

    private record StoredItem(long id, long menuItemId, String name, BigDecimal unitPrice, int quantity, String note,
                              BigDecimal lineTotal) {}
}
