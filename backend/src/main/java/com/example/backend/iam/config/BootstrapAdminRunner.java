package com.example.backend.iam.config;

import com.example.backend.common.config.RestaurantProperties;
import com.example.backend.iam.service.AccountService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Optionally initializes the first ADMIN account from environment configuration on an empty IAM table.
 */
@Component
@Profile("!health")
public class BootstrapAdminRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(BootstrapAdminRunner.class);
    private final AccountService accounts;
    private final RestaurantProperties properties;

    public BootstrapAdminRunner(AccountService accounts, RestaurantProperties properties) {
        this.accounts = accounts;
        this.properties = properties;
    }

    @Override
    public void run(ApplicationArguments args) {
        var security = properties.security();
        if (security != null
                && accounts.bootstrapInitialAdmin(security.bootstrapAdminEmail(), security.bootstrapAdminPassword())) {
            log.info("Bootstrapped initial administrator account");
        }
    }
}
