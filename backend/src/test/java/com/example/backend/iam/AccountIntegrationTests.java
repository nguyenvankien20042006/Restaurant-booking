package com.example.backend.iam;

import com.example.backend.ChatCsrf;
import com.example.backend.iam.security.JwtService;
import org.flywaydb.core.Flyway;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assumptions.assumeTrue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "server.forward-headers-strategy=framework")
@Import({AccountIntegrationTests.Fixtures.class, AccountIntegrationTests.StaffProbe.class})
@ExtendWith(OutputCaptureExtension.class)
class AccountIntegrationTests {

    private static final String HUMAN_PASSWORD = "MyIAM-test-password!123";
    private static final String CUSTOMER_EMAIL = "Customer.T04@example.com";
    private static final String ADMIN_EMAIL = "admin.t04@example.com";
    private static final String SECOND_ADMIN_EMAIL = "other.admin.t04@example.com";
    private static final String RECEPTIONIST_EMAIL = "receptionist.t04@example.com";

    @LocalServerPort
    int port;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    TestClock clock;

    @Autowired
    JwtService jwt;

    private final HttpClient client = HttpClient.newHttpClient();

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry properties) {
        String mysql = System.getenv("IAM_TEST_MYSQL_URL");
        if (mysql == null || mysql.isBlank()) {
            properties.add("spring.datasource.url", () -> "jdbc:h2:mem:iam");
            properties.add("spring.datasource.username", () -> "sa");
            properties.add("spring.datasource.password", () -> "");
            properties.add("spring.flyway.enabled", () -> false);
            properties.add("spring.jpa.hibernate.ddl-auto", () -> "create-drop");
        } else {
            String username = System.getenv("IAM_TEST_MYSQL_USER");
            String password = System.getenv("IAM_TEST_MYSQL_PASSWORD");
            Flyway.configure().dataSource(mysql, username, password).target("2").load().migrate();
            try (var connection = java.sql.DriverManager.getConnection(mysql, username, password);
                 var statement = connection.createStatement()) {
                statement.executeUpdate("""
                        INSERT INTO reservations (code, customer_id, table_id, start_time, end_time, party_size,
                                                  contact_name, contact_phone, source)
                        VALUES ('RB261212-OLD01', 100, 1, '2026-12-12 18:00', '2026-12-12 20:00', 2,
                                'Legacy contact', '0901234567', 'WEB')
                        """);
            } catch (java.sql.SQLException ex) {
                throw new IllegalStateException("IAM MySQL tests require an empty disposable schema", ex);
            }
            properties.add("spring.datasource.url", () -> mysql);
            properties.add("spring.datasource.username", () -> username);
            properties.add("spring.datasource.password", () -> password);
        }
        properties.add("app.security.jwt-secret", () -> "TEST-ONLY-0123456789abcdef0123456789abcdef0123456789abcdef0123456");
    }

    @BeforeEach
    void advancePastRateLimitWindows() {
        clock.advance(Duration.ofMinutes(6));
    }

    @Test
    void registersCustomerWithNormalizedContactAndStoresOnlyBcrypt(CapturedOutput output) throws Exception {
        JSONObject input = registration(" " + CUSTOMER_EMAIL + " ", HUMAN_PASSWORD)
                .put("role", "ADMIN").put("status", "LOCKED");
        var response = request("POST", "/auth/register", null, input);
        assertEquals(201, response.statusCode(), response.body());
        JSONObject session = json(response);
        JSONObject user = session.getJSONObject("user");
        assertEquals(CUSTOMER_EMAIL.toLowerCase(Locale.ROOT), user.getString("email"));
        assertEquals("Nguyễn An", user.getString("fullName"));
        assertEquals("0901234567", user.getString("phone"));
        assertEquals("vi", user.getString("preferredLanguage"));
        assertEquals("CUSTOMER", user.getString("role"));
        assertEquals("ACTIVE", user.getString("status"));
        assertEquals(200, request("GET", "/auth/me", session.getString("token"), null).statusCode());
        String hash = jdbc.queryForObject("select password_hash from users where id = ?", String.class,
                user.getLong("id"));
        assertTrue(hash.matches("\\$2[aby]?\\$[0-9]{2}\\$[./A-Za-z0-9]{53}"));
        assertFalse(response.body().contains(hash));
        assertFalse(response.body().contains(HUMAN_PASSWORD));
        assertFalse(output.getAll().contains(HUMAN_PASSWORD));

        assertEquals(409, request("POST", "/auth/register", null,
                registration("  CUSTOMER.t04@example.com ", HUMAN_PASSWORD)).statusCode());
        assertEquals(400, request("POST", "/auth/register", null,
                registration("invalid.t04@example.com", "1234567")).statusCode());
        assertEquals(400, request("POST", "/auth/register", null,
                registration("invalid.t04@example.com", "ế".repeat(25))).statusCode());
        assertEquals(400, request("POST", "/auth/register", null,
                registration("invalid.t04@example.com", HUMAN_PASSWORD).put("phone", "12345")).statusCode());
        assertEquals(400, request("POST", "/auth/register", null,
                registration("invalid.t04@example.com", HUMAN_PASSWORD).put("confirmPassword", "not matching")).statusCode());
        JSONObject missingConfirmation = registration("invalid.t04@example.com", HUMAN_PASSWORD);
        missingConfirmation.remove("confirmPassword");
        assertEquals(400, request("POST", "/auth/register", null, missingConfirmation).statusCode());
        assertEquals(201, request("POST", "/auth/register", null,
                registration("byte-limit.t04@example.com", "ế".repeat(24))).statusCode());
    }

    @Test
    void loginUsesGenericErrorsAndExpiresJwtAfter24Hours(CapturedOutput output) throws Exception {
        String email = "login.t04@example.com";
        register(email);
        var missing = login("nobody.t04@example.com", HUMAN_PASSWORD);
        var wrong = login(email, "wrongPassword!99");
        assertEquals(401, missing.statusCode());
        assertEquals(401, wrong.statusCode());
        assertEquals("AUTH_INVALID_CREDENTIALS", json(missing).getString("code"));
        assertEquals("AUTH_INVALID_CREDENTIALS", json(wrong).getString("code"));
        assertEquals(json(missing).getString("message"), json(wrong).getString("message"));
        assertFalse(output.getAll().contains("wrongPassword!99"));

        var response = login(" LOGIN.t04@example.com ", HUMAN_PASSWORD);
        assertEquals(200, response.statusCode(), response.body());
        JSONObject session = json(response);
        assertEquals("Bearer", session.getString("tokenType"));
        assertEquals(86_400, session.getLong("expiresIn"));
        String token = session.getString("token");
        JSONObject claims = new JSONObject(new String(Base64.getUrlDecoder().decode(token.split("\\.")[1]),
                StandardCharsets.UTF_8));
        assertEquals(86_400, claims.getLong("exp") - claims.getLong("iat"));
        clock.advance(Duration.ofHours(24).minusSeconds(1));
        assertEquals(200, request("GET", "/auth/me", token, null).statusCode());
        clock.advance(Duration.ofSeconds(1));
        var expired = request("GET", "/auth/me", token, null);
        assertEquals(401, expired.statusCode());
        assertEquals("AUTH_TOKEN_EXPIRED", json(expired).getString("code"));
    }

    @Test
    void loginLimitsFailuresPerIpAndNormalizedEmailAndHonorsRetryAfter() throws Exception {
        String email = "limited.t04@example.com";
        register(email);
        for (int i = 0; i < 5; i++) {
            assertEquals(401, login(email, "wrong password").statusCode());
        }
        var tooMany = login(" LIMITED.t04@example.com ", HUMAN_PASSWORD);
        assertEquals(429, tooMany.statusCode());
        assertEquals("300", tooMany.headers().firstValue("Retry-After").orElseThrow());
        assertEquals(401, login("unrelated.t04@example.com", "wrong password").statusCode());
        clock.advance(Duration.ofSeconds(299));
        assertEquals("1", login(email, HUMAN_PASSWORD).headers().firstValue("Retry-After").orElseThrow());
        clock.advance(Duration.ofSeconds(1));
        assertEquals(200, login(email, HUMAN_PASSWORD).statusCode());
    }

    @Test
    void profileCanOnlyChangeEditableFieldsOfCurrentUser() throws Exception {
        JSONObject first = register("profile.t04@example.com");
        JSONObject other = register("other.profile.t04@example.com");
        String token = first.getString("token");
        String target = "/users/me";
        var unauth = request("GET", "/auth/me", null, null);
        assertEquals(401, unauth.statusCode());
        assertEquals("AUTH_REQUIRED", json(unauth).getString("code"));
        var invalidToken = request("GET", "/auth/me", "malformed.jwt.token", null);
        assertEquals(401, invalidToken.statusCode());
        assertEquals("AUTH_TOKEN_INVALID", json(invalidToken).getString("code"));
        assertEquals(401, request("PUT", target, null, new JSONObject()).statusCode());
        JSONObject changes = new JSONObject(Map.of("fullName", "  Tên mới  ", "phone", "0917654321",
                "preferredLanguage", "en", "id", other.getJSONObject("user").getLong("id"),
                "role", "ADMIN", "email", "changed.t04@example.com"));
        var updated = request("PUT", target, token, changes);
        assertEquals(200, updated.statusCode(), updated.body());
        JSONObject me = json(request("GET", "/auth/me", token, null));
        assertEquals(first.getJSONObject("user").getLong("id"), me.getLong("id"));
        assertEquals("Tên mới", me.getString("fullName"));
        assertEquals("0917654321", me.getString("phone"));
        assertEquals("en", me.getString("preferredLanguage"));
        assertEquals("profile.t04@example.com", me.getString("email"));
        assertEquals("CUSTOMER", me.getString("role"));
        assertEquals("Nguyễn An", json(request("GET", "/auth/me", other.getString("token"), null)).getString("fullName"));
        assertEquals(400, request("PUT", target, token, changes.put("preferredLanguage", "fr")).statusCode());
    }

    @Test
    void onlyAdminsCanManageAccountsAndStaffRoutesCheckTheCurrentRole() throws Exception {
        String admin = promoteToAdmin(adminAccount());
        JSONObject customer = register("rbac.t04@example.com");
        String customerToken = customer.getString("token");
        JSONObject receptionistInput = registration(RECEPTIONIST_EMAIL, HUMAN_PASSWORD).put("role", "ADMIN");
        String adminUsers = "/admin/users";
        assertEquals(401, request("GET", adminUsers, null, null).statusCode());
        assertEquals(403, request("GET", adminUsers, customerToken, null).statusCode());
        assertEquals(403, request("POST", adminUsers, customerToken, receptionistInput).statusCode());

        var created = request("POST", adminUsers, admin, receptionistInput);
        assertEquals(201, created.statusCode(), created.body());
        assertEquals("RECEPTIONIST", json(created).getString("role"));
        assertFalse(json(created).has("passwordHash"));
        String receptionist = json(login(RECEPTIONIST_EMAIL, HUMAN_PASSWORD)).getString("token");
        assertEquals(403, request("GET", adminUsers, receptionist, null).statusCode());
        assertEquals(403, request("POST", adminUsers, receptionist, receptionistInput).statusCode());
        String statusPath = adminUsers + "/" + json(created).getLong("id") + "/status";
        assertEquals(403, request("PATCH", statusPath, receptionist, status("LOCKED")).statusCode());
        assertEquals(403, request("PATCH", statusPath, customerToken, status("LOCKED")).statusCode());
        assertEquals(200, request("GET", "/staff/test-probe", receptionist, null).statusCode());
        assertEquals(200, request("GET", "/staff/test-probe", admin, null).statusCode());
        assertEquals(403, request("GET", "/staff/test-probe", customerToken, null).statusCode());
        assertEquals(401, request("GET", "/staff/test-probe", null, null).statusCode());
        var listed = request("GET", adminUsers + "?role=RECEPTIONIST&status=ACTIVE", admin, null);
        assertEquals(200, listed.statusCode(), listed.body());
        JSONArray matches = new JSONArray(listed.body());
        assertTrue(matches.length() > 0);
        for (int i = 0; i < matches.length(); i++) {
            assertEquals("RECEPTIONIST", matches.getJSONObject(i).getString("role"));
            assertEquals("ACTIVE", matches.getJSONObject(i).getString("status"));
        }
        assertEquals(0, new JSONArray(request("GET", adminUsers + "?role=RECEPTIONIST&status=LOCKED",
                admin, null).body()).length());
        assertEquals(400, request("GET", adminUsers + "?role=INVALID", admin, null).statusCode());
    }

    @Test
    void lockedUsersLoseAccessAndAdminCannotLockSelfOrLastAdmin() throws Exception {
        long adminId = adminAccount();
        String admin = promoteToAdmin(adminId);
        String adminPath = "/admin/users/" + adminId + "/status";
        assertEquals("LAST_ACTIVE_ADMIN",
                json(request("PATCH", adminPath, admin, status("LOCKED"))).getString("code"));
        JSONObject second = register(SECOND_ADMIN_EMAIL);
        long secondAdmin = second.getJSONObject("user").getLong("id");
        String secondToken = promoteToAdmin(secondAdmin);
        assertEquals("CANNOT_LOCK_SELF",
                json(request("PATCH", adminPath, admin, status("LOCKED"))).getString("code"));
        assertEquals(200, request("PATCH", "/admin/users/" + secondAdmin + "/status", admin,
                status("LOCKED")).statusCode());
        var lockedSecond = request("GET", "/admin/users", secondToken, null);
        assertEquals(403, lockedSecond.statusCode());
        assertEquals("ACCOUNT_LOCKED", json(lockedSecond).getString("code"));

        var created = request("POST", "/admin/users", admin,
                registration("locking.t04@example.com", HUMAN_PASSWORD));
        assertEquals(201, created.statusCode(), created.body());
        String email = json(created).getString("email");
        String path = "/admin/users/" + json(created).getLong("id") + "/status";
        String token = json(login(email, HUMAN_PASSWORD)).getString("token");
        assertEquals("LOCKED", json(request("PATCH", path, admin, status("LOCKED"))).getString("status"));
        var lockedWrongPassword = login(email, "wrong-password-1");
        assertEquals(401, lockedWrongPassword.statusCode());
        assertEquals("AUTH_INVALID_CREDENTIALS", json(lockedWrongPassword).getString("code"));
        var lockedLogin = login(email, HUMAN_PASSWORD);
        assertEquals(403, lockedLogin.statusCode());
        assertEquals("ACCOUNT_LOCKED", json(lockedLogin).getString("code"));
        var lockedMe = request("GET", "/auth/me", token, null);
        assertEquals(403, lockedMe.statusCode());
        assertEquals("ACCOUNT_LOCKED", json(lockedMe).getString("code"));
        var lockedStaff = request("GET", "/staff/test-probe", token, null);
        assertEquals(403, lockedStaff.statusCode());
        assertEquals("ACCOUNT_LOCKED", json(lockedStaff).getString("code"));
        assertEquals("ACTIVE", json(request("PATCH", path, admin, status("ACTIVE"))).getString("status"));
        assertEquals(200, login(email, HUMAN_PASSWORD).statusCode());
        assertEquals(404, request("PATCH", "/admin/users/9999999999/status", admin, status("ACTIVE")).statusCode());
    }

    @Test
    void chatWritesRequireMatchingCsrfEvenWithoutOwnerCookieOrWithValidBearer() throws Exception {
        var bearer = register("csrf@example.test").getString("token");
        var csrf = ChatCsrf.fetch(client, port);
        var other = ChatCsrf.fetch(client, port);
        var post = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/chat/messages"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"message\":\"hello\"}")).build();
        var first = client.send(csrf.apply(post), HttpResponse.BodyHandlers.ofString());
        assertEquals(200, first.statusCode());
        var owner = first.headers().firstValue("Set-Cookie").orElseThrow().split(";", 2)[0];
        var delete = HttpRequest.newBuilder(post.uri().resolve("sessions/" + json(first).getString("sessionId")))
                .DELETE().build();
        // New chat routes are protected unless explicitly reviewed as JWT-only.
        assertCsrfDenied(HttpRequest.newBuilder(post.uri().resolve("future-action"))
                .POST(HttpRequest.BodyPublishers.noBody()).build());
        for (var write : List.of(post, delete)) {
            assertCsrfDenied(write);
            assertCsrfDenied(HttpRequest.newBuilder(write, (k, v) -> true)
                    .header("Authorization", "Bearer " + bearer).build());
            assertCsrfDenied(HttpRequest.newBuilder(write, (k, v) -> true)
                    .header("X-XSRF-TOKEN", csrf.token()).build());
            var withOwner = HttpRequest.newBuilder(write, (k, v) -> true).header("Cookie", owner).build();
            assertCsrfDenied(HttpRequest.newBuilder(withOwner, (k, v) -> true)
                    .header("Authorization", "Bearer " + bearer).build());
            assertCsrfDenied(HttpRequest.newBuilder(write, (k, v) -> true)
                    .header("Cookie", owner + "; " + csrf.cookie()).build());
            assertCsrfDenied(new ChatCsrf(csrf.cookie(), other.token()).apply(withOwner));
            assertCsrfDenied(new ChatCsrf(csrf.cookie(), "invalid").apply(withOwner));
        }
        var valid = csrf.apply(HttpRequest.newBuilder(delete, (k, v) -> true).header("Cookie", owner).build());
        assertEquals(204, client.send(valid, HttpResponse.BodyHandlers.discarding()).statusCode());
    }

    private void assertCsrfDenied(HttpRequest request) throws Exception {
        var response = client.send(request, HttpResponse.BodyHandlers.ofString());
        assertEquals(403, response.statusCode());
        assertEquals("CSRF_INVALID", json(response).getString("code"));
    }

    @Test
    void forwardedHttpsSecuresBothChatCookiesWithoutCreatingSession() throws Exception {
        var uri = URI.create("http://127.0.0.1:" + port + "/api/v1/chat/csrf");
        var get = HttpRequest.newBuilder(uri).header("X-Forwarded-Proto", "https").GET().build();
        var response = client.send(get, HttpResponse.BodyHandlers.ofString());
        assertEquals(200, response.statusCode());
        var csrf = new ChatCsrf(response.headers().firstValue("Set-Cookie").orElseThrow().split(";", 2)[0],
                json(response).getString("token"));
        var post = HttpRequest.newBuilder(uri.resolve("messages")).header("X-Forwarded-Proto", "https")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"message\":\"hello\"}")).build();
        var reply = client.send(csrf.apply(post), HttpResponse.BodyHandlers.ofString());
        assertEquals(200, reply.statusCode());
        for (var result : List.of(response, reply)) {
            var cookies = result.headers().allValues("Set-Cookie");
            assertEquals(1, cookies.size());
            String cookie = cookies.get(0);
            assertTrue(cookie.contains("Secure") && cookie.contains("HttpOnly")
                    && cookie.contains("SameSite=Strict") && cookie.contains("Path=/api/v1/chat"));
            assertFalse(cookie.contains("Domain=") || cookie.contains("JSESSIONID"));
        }
    }

    @Test
    void apiLimitReturnsRetryAfterAndExistingOwnershipChecksStillReturn404() throws Exception {
        var csrf = ChatCsrf.fetch(client, port);
        var chat = request("POST", "/chat/messages", null, new JSONObject().put("message", "Available menu"), csrf);
        assertEquals(200, chat.statusCode(), chat.body());
        var outsider = request("DELETE", "/chat/sessions/" + json(chat).getString("sessionId"), null, null, csrf);
        assertEquals(404, outsider.statusCode());
        // The CSRF bootstrap, message and delete have used three of the 120 requests.
        for (int i = 0; i < 117; i++) {
            assertEquals(401, request("GET", "/auth/me", null, null).statusCode(), "request " + i);
        }
        var response = request("GET", "/auth/me", null, null);
        assertEquals(429, response.statusCode());
        assertEquals("60", response.headers().firstValue("Retry-After").orElseThrow());
        assertEquals("RATE_LIMITED", json(response).getString("code"));
        clock.advance(Duration.ofMinutes(1));
        assertEquals(401, request("GET", "/auth/me", null, null).statusCode());
    }

    @Test
    void mysqlMigrationPreservesLegacyOwnersAndEnforcesUniqueEmailAndForeignKey() {
        assumeTrue(System.getenv("IAM_TEST_MYSQL_URL") != null);
        assertEquals("LOCKED", jdbc.queryForObject("select status from users where id = 100", String.class));
        assertEquals("!", jdbc.queryForObject("select password_hash from users where id = 100", String.class));
        assertEquals(100L, jdbc.queryForObject("select customer_id from reservations where code = 'RB261212-OLD01'",
                Long.class));
        assertThrows(org.springframework.dao.DataIntegrityViolationException.class,
                () -> jdbc.update("update reservations set customer_id = 999999999 where code = 'RB261212-OLD01'"));
        assertThrows(org.springframework.dao.DuplicateKeyException.class, () -> jdbc.update("""
                insert into users (email, password_hash, full_name, phone)
                values ('RESERVATION-100@LEGACY.INVALID', '!', 'Duplicate', '')
                """));
    }

    @Test
    void mysqlMigrationPreservesLegacyTableAndEnforcesTableForeignKey() {
        assumeTrue(System.getenv("IAM_TEST_MYSQL_URL") != null);
        assertEquals("INACTIVE", jdbc.queryForObject("""
                select t.status from reservations r join dining_tables t on t.id = r.table_id
                join areas a on a.id = t.area_id where r.code = 'RB261212-OLD01' and t.id = 1
                and t.deleted_at is not null and a.deleted_at is not null
                """, String.class));
        assertThrows(org.springframework.dao.DataIntegrityViolationException.class,
                () -> jdbc.update("update reservations set table_id = 999999999 where code = 'RB261212-OLD01'"));
    }

    private long adminAccount() throws Exception {
        Long id = jdbc.queryForObject("select min(id) from users where email = ?", Long.class, ADMIN_EMAIL);
        return id == null ? register(ADMIN_EMAIL).getJSONObject("user").getLong("id") : id;
    }

    private String promoteToAdmin(long id) {
        jdbc.update("update users set role = 'ADMIN' where id = ?", id);
        return jwt.issue(id);
    }

    private JSONObject register(String email) throws Exception {
        var response = request("POST", "/auth/register", null, registration(email, HUMAN_PASSWORD));
        assertEquals(201, response.statusCode(), response.body());
        return json(response);
    }

    private HttpResponse<String> login(String email, String password) throws Exception {
        return request("POST", "/auth/login", null, new JSONObject(Map.of("email", email, "password", password)));
    }

    private HttpResponse<String> request(String method, String path, String token, JSONObject body) throws Exception {
        return request(method, path, token, body, null);
    }

    private HttpResponse<String> request(String method, String path, String token, JSONObject body, ChatCsrf csrf)
            throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
                .timeout(Duration.ofSeconds(10))
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(body.toString()));
        if (body != null) request.header("Content-Type", "application/json");
        if (token != null) request.header("Authorization", "Bearer " + token);
        return client.send(csrf == null ? request.build() : csrf.apply(request.build()), HttpResponse.BodyHandlers.ofString());
    }

    private static JSONObject registration(String email, String password) {
        return new JSONObject(Map.of("email", email, "fullName", " Nguyễn An ", "phone", " +84901234567 ",
                "password", password, "confirmPassword", password));
    }

    private static JSONObject status(String value) throws JSONException {
        return new JSONObject().put("status", value);
    }

    private static JSONObject json(HttpResponse<String> response) throws JSONException {
        return new JSONObject(response.body());
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class Fixtures {
        @Bean
        @Primary
        TestClock testClock() {
            return new TestClock();
        }

    }

    @TestComponent
    @RestController
    static class StaffProbe {
        @GetMapping("/api/v1/staff/test-probe")
        String get() {
            return "staff";
        }
    }

    static final class TestClock extends Clock {
        private final AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-12T10:00:00Z"));

        void advance(Duration duration) {
            now.updateAndGet(instant -> instant.plus(duration));
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return Clock.tick(this, Duration.ofMillis(1)).withZone(zone);
        }

        @Override
        public Instant instant() {
            return now.get();
        }
    }
}
