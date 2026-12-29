package com.example.backend.booking.service;

import com.example.backend.booking.dto.ReservationCreateRequest;
import com.example.backend.booking.dto.ReservationResponse;
import com.example.backend.booking.entity.IdempotencyRecord;
import com.example.backend.booking.entity.Reservation;
import com.example.backend.booking.entity.ReservationItem;
import com.example.backend.booking.entity.ReservationLog;
import com.example.backend.booking.repository.IdempotencyRepository;
import com.example.backend.booking.repository.ReservationItemRepository;
import com.example.backend.booking.repository.ReservationLogRepository;
import com.example.backend.booking.repository.ReservationRepository;
import com.example.backend.common.config.RestaurantProperties;
import com.example.backend.common.exception.BusinessRuleException;
import com.example.backend.common.exception.ConflictException;
import com.example.backend.common.exception.ValidationException;
import com.example.backend.common.validation.VietnamesePhoneNumber;
import com.example.backend.floor.service.FloorService;
import com.example.backend.iam.dto.UserResponse;
import com.example.backend.iam.service.AccountService;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.ObjectMapper;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;

@Service
@Profile("!health")
public class ReservationCreationService {

    private enum Operation {
        WEB("POST /api/v1/reservations"),
        CHATBOT("POST /api/v1/chat/drafts/{draftId}/confirm");

        final String endpoint;

        Operation(String endpoint) {
            this.endpoint = endpoint;
        }
    }

    private static final String CODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    private static final DateTimeFormatter CODE_DATE = DateTimeFormatter.ofPattern("yyMMdd", Locale.ROOT);
    private static final int CODE_ATTEMPTS = 3;

    private final ReservationRepository orders;
    private final ReservationItemRepository items;
    private final ReservationLogRepository logs;
    private final IdempotencyRepository requests;
    private final ReservationService conflicts;
    private final ReservationPricingService pricing;
    private final BookingTimePolicy timePolicy;
    private final AccountService accounts;
    private final FloorService floor;
    private final ObjectMapper json;
    private final TransactionTemplate transactions;
    private final int maxFutureReservations;
    private final SecureRandom random = new SecureRandom();

    public ReservationCreationService(ReservationRepository orders, ReservationItemRepository items,
                                      ReservationLogRepository logs, IdempotencyRepository requests,
                                      ReservationService conflicts, ReservationPricingService pricing,
                                      BookingTimePolicy timePolicy, AccountService accounts, FloorService floor,
                                      ObjectMapper json, PlatformTransactionManager transactionManager,
                                      RestaurantProperties properties) {
        this.orders = orders;
        this.items = items;
        this.logs = logs;
        this.requests = requests;
        this.conflicts = conflicts;
        this.pricing = pricing;
        this.timePolicy = timePolicy;
        this.accounts = accounts;
        this.floor = floor;
        this.json = json;
        this.maxFutureReservations = properties.booking().maxActiveBookingsPerCustomer();
        this.transactions = new TransactionTemplate(transactionManager);
        this.transactions.setIsolationLevel(TransactionDefinition.ISOLATION_READ_COMMITTED);
    }

    public Result create(long customerId, String rawKey, ReservationCreateRequest request) {
        return execute(customerId, normalizeKey(rawKey), Operation.WEB, hash(request), ignored -> new CheckedRequest(request, () -> {}));
    }

    public record CheckedRequest(ReservationCreateRequest request, Runnable afterMenuLock) {}

    // Resolve and consume the draft only on a new request, inside the same transaction as the order.
    public Result confirmDraft(long customerId, String rawKey, UUID draftId,
                               Function<UserResponse, CheckedRequest> consumeDraft) {
        return execute(customerId, normalizeKey(rawKey), Operation.CHATBOT, hash(draftId), consumeDraft);
    }

    private Result execute(long customerId, String key, Operation operation, String payloadHash,
                           Function<UserResponse, CheckedRequest> resolve) {
        for (int attempt = 1; ; attempt++) {
            try {
                return transactions.execute(status -> createOrReplay(customerId, key, operation, payloadHash, resolve));
            } catch (DataIntegrityViolationException ex) {
                if (attempt >= CODE_ATTEMPTS || !isCodeCollision(ex)) {
                    throw ex;
                }
            } catch (ConcurrencyFailureException ex) {
                throw new ConflictException("CONCURRENT_MODIFICATION", "The reservation changed concurrently; retry");
            }
        }
    }

    private Result createOrReplay(long customerId, String key, Operation operation, String payloadHash,
                                  Function<UserResponse, CheckedRequest> resolve) {
        // Serialize this customer's requests first, then acquire the table lock.
        var customer = accounts.lockCustomerForBooking(customerId);
        var existing = requests.findByCallerIdAndEndpointAndRequestKey(customerId, operation.endpoint, key);
        if (existing.isPresent()) {
            IdempotencyRecord record = existing.get();
            if (!record.getPayloadHash().equals(payloadHash)) {
                throw new ConflictException("IDEMPOTENCY_KEY_REUSED", "The key was already used with a different request");
            }
            return new Result(json.readValue(record.getResponseBody(), ReservationResponse.class), true);
        }

        var checked = resolve.apply(customer);
        var request = checked.request();
        LocalDateTime start = parseStart(request.startTime());
        String contactPhone = VietnamesePhoneNumber.normalize(request.contactPhone(), "contactPhone");
        long tableId = request.tableId().longValueExact();
        int partySize = request.partySize().intValueExact();
        var table = floor.lockTableForBooking(tableId, partySize);

        LocalDateTime now = timePolicy.now();
        timePolicy.requireAllowed(start, now);
        LocalDateTime end = timePolicy.endTime(start);
        requireAvailable(customerId, tableId, start, end, now);

        var quote = pricing.quote(request.items(), request.expectedTotal());
        checked.afterMenuLock().run();
        LocalDateTime savedAt = now.truncatedTo(ChronoUnit.MICROS);
        Reservation order = orders.saveAndFlush(new Reservation(generateCode(start), customerId, tableId, start, end,
                partySize, request.contactName(), contactPhone, request.note(), quote.total(), savedAt, operation.name()));
        List<ReservationItem> savedItems = items.saveAll(quote.items().stream()
                .map(item -> new ReservationItem(order, item.id(), item.name(), item.unitPrice(), item.quantity(),
                        item.note()))
                .toList());
        logs.save(ReservationLog.creation(order));

        ReservationResponse response = ReservationResponse.from(order, table, savedItems);
        requests.save(new IdempotencyRecord(customerId, operation.endpoint, key, payloadHash, json.writeValueAsString(response), savedAt));
        return new Result(response, false);
    }

    private void requireAvailable(long customerId, long tableId, LocalDateTime start, LocalDateTime end,
                                  LocalDateTime now) {
        if (conflicts.hasTableConflict(tableId, start, end)) {
            throw new ConflictException("TABLE_ALREADY_BOOKED", "The table is already booked for this slot");
        }
        var conflict = conflicts.findCustomerConflict(customerId, start, end);
        if (conflict.isPresent()) {
            var existing = conflict.get();
            throw new BusinessRuleException(
                    "CUSTOMER_OVERLAPPING_RESERVATION",
                    "The customer has an overlapping reservation",
                    Map.of(
                            "code", existing.code(),
                            "startTime", existing.startTime().format(DateTimeFormatter.ISO_OFFSET_DATE_TIME),
                            "endTime", existing.endTime().format(DateTimeFormatter.ISO_OFFSET_DATE_TIME)));
        }
        if (conflicts.countFutureReservations(customerId, now) >= maxFutureReservations) {
            throw new BusinessRuleException("ACTIVE_RESERVATION_LIMIT", "The customer has reached the future reservation limit");
        }
    }

    private String generateCode(LocalDateTime start) {
        StringBuilder code = new StringBuilder("RB").append(start.format(CODE_DATE)).append('-');
        for (int i = 0; i < 5; i++) {
            code.append(CODE_ALPHABET.charAt(random.nextInt(CODE_ALPHABET.length())));
        }
        return code.toString();
    }

    private static boolean isCodeCollision(DataIntegrityViolationException ex) {
        return ex.getCause() instanceof ConstraintViolationException violation && violation.getConstraintName() != null
                && violation.getConstraintName().toLowerCase(Locale.ROOT).contains("uk_reservation_code");
    }

    private String hash(Object request) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(json.writeValueAsBytes(request));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is unavailable", ex);
        }
    }

    private static String normalizeKey(String rawKey) {
        if (rawKey != null && rawKey.length() == 36) {
            try {
                UUID key = UUID.fromString(rawKey);
                if (key.version() == 4 && key.variant() == 2 && key.toString().equalsIgnoreCase(rawKey)) {
                    return key.toString();
                }
            } catch (IllegalArgumentException ignored) {
                // The header is validated below for both missing and malformed inputs.
            }
        }
        throw new ValidationException("Invalid Idempotency-Key", Map.of("Idempotency-Key", "Use a UUID v4"));
    }

    private static LocalDateTime parseStart(String startTime) {
        try {
            return OffsetDateTime.parse(startTime).toLocalDateTime();
        } catch (DateTimeParseException ex) {
            throw new ValidationException("Invalid startTime", Map.of("startTime", "Use a valid date and time at +07:00"));
        }
    }

    public record Result(ReservationResponse reservation, boolean replayed) {}
}
