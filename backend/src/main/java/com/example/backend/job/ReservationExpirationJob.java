package com.example.backend.job;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Scheduled lifecycle handler for expired PENDING approvals and CONFIRMED no-shows (SRS FR-07.04, NFR-R03.1).
 * Implementation of state transitions and append-only audit logs will be wired in T17.
 */
@Component
@Profile("!health")
public class ReservationExpirationJob {

    private static final Logger log = LoggerFactory.getLogger(ReservationExpirationJob.class);

    @Scheduled(fixedDelayString = "${app.jobs.expiration-interval-ms:30000}")
    public void processExpiredReservations() {
        log.trace("Reservation expiration sweep tick");
    }

    @Configuration
    @Profile("!health")
    @EnableScheduling
    static class SchedulingConfig {
    }
}
