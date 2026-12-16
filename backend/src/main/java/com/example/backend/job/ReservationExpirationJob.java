package com.example.backend.job;

import com.example.backend.booking.service.BookingTimePolicy;
import com.example.backend.booking.service.ReservationLifecycleService;
import com.example.backend.booking.service.ReservationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Scheduled lifecycle handler for expired PENDING approvals and CONFIRMED no-shows (SRS FR-07.04, NFR-R03.1).
 */
@Component
@Profile("!health")
public class ReservationExpirationJob {

    private static final Logger log = LoggerFactory.getLogger(ReservationExpirationJob.class);
    private static final int BATCH_SIZE = 100;
    private final ReservationService reservations;
    private final ReservationLifecycleService lifecycle;
    private final BookingTimePolicy times;

    public ReservationExpirationJob(ReservationService reservations, ReservationLifecycleService lifecycle,
                                    BookingTimePolicy times) {
        this.reservations = reservations;
        this.lifecycle = lifecycle;
        this.times = times;
    }

    @Scheduled(fixedRateString = "${app.jobs.expiration-interval-ms:30000}")
    public void processExpiredReservations() {
        var now = times.now();
        var cutoff = times.expirationCutoff(now);
        long afterId = 0;
        List<Long> ids;
        do {
            ids = reservations.findExpiringIds(afterId, cutoff, BATCH_SIZE);
            for (long id : ids) {
                try {
                    lifecycle.expire(id, now);
                } catch (RuntimeException failure) {
                    log.warn("Unable to expire reservation {}; will retry on the next sweep", id, failure);
                }
                afterId = id;
            }
        } while (ids.size() == BATCH_SIZE);
    }

    @Configuration
    @Profile("!health")
    @ConditionalOnProperty(name = "app.jobs.expiration-enabled", matchIfMissing = true)
    @EnableScheduling
    static class SchedulingConfig {
    }
}
