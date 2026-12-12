package com.example.backend.iam;

import com.example.backend.iam.domain.UserRole;
import com.example.backend.iam.repository.UserAccountRepository;
import com.example.backend.iam.service.AccountService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:iam-bootstrap",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "app.security.jwt-secret=TEST-ONLY-0123456789abcdef0123456789abcdef0123456789abcdef0123456",
        "app.security.bootstrap-admin-email= Boot.Admin@example.com ",
        "app.security.bootstrap-admin-password=Bootstrap!Password123"
})
class BootstrapAdminTests {

    @Autowired
    UserAccountRepository users;

    @Autowired
    AccountService accounts;

    @Test
    void bootstrapsFirstAdminOnceFromConfiguredCredentials() {
        var admin = users.findByEmail("boot.admin@example.com").orElseThrow();
        assertEquals(UserRole.ADMIN, admin.getRole());
        assertEquals(1, users.countByRole(UserRole.ADMIN));
        assertFalse(accounts.bootstrapInitialAdmin("second.admin@example.com", "Another!Password123"));
        assertTrue(users.findByEmail("second.admin@example.com").isEmpty());
    }
}
