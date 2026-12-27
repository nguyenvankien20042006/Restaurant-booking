package com.example.backend.chat.service;

import com.example.backend.booking.dto.AvailabilityResponse;
import com.example.backend.booking.dto.ReservationCreateRequest;
import com.example.backend.booking.service.ReservationCreationService;
import com.example.backend.chat.dto.ChatMessageResponse.Draft;
import com.example.backend.chat.dto.ChatMessageResponse.MenuCard;
import com.example.backend.common.config.RestaurantProperties;
import com.example.backend.common.exception.ApiException;
import com.example.backend.common.exception.ResourceNotFoundException;
import com.example.backend.common.exception.ValidationException;
import com.example.backend.iam.dto.UserResponse;
import com.example.backend.menu.service.MenuItemService;
import com.example.backend.common.exception.ConflictException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@Profile("!health")
@RequiredArgsConstructor
public class ChatDraftService {

    private final EntityManager db;
    private final ObjectMapper json;
    private final ReservationCreationService creation;
    private final RestaurantProperties properties;
    private final Clock clock;
    private final MenuItemService menu;

    @Transactional
    public Draft propose(long customerId, AvailabilityResponse slot, AvailabilityResponse.Table table,
                         List<MenuCard> items) {
        var expiry = clock.instant().atOffset(ZoneOffset.UTC).plusMinutes(properties.booking().draftExpiryMinutes());
        var total = items.stream().map(MenuCard::total).reduce(BigDecimal.ZERO, BigDecimal::add);
        var draft = new Draft(UUID.randomUUID(), expiry, slot.startTime(), table, slot.partySize(), items, total);
        db.persist(new ChatDraft(draft.draftId().toString(), customerId, json.writeValueAsString(draft),
                expiry.toLocalDateTime()));
        return draft;
    }

    @Transactional
    public Draft current(long customerId, UUID draftId) {
        if (draftId == null) return null;
        var row = db.find(ChatDraft.class, draftId.toString(), LockModeType.PESSIMISTIC_WRITE);
        if (row == null || row.customerId != customerId || row.proposal == null
                || !row.expiresAt.isAfter(LocalDateTime.ofInstant(clock.instant(), ZoneOffset.UTC))) return null;
        return json.readValue(row.proposal, Draft.class);
    }

    @Transactional
    public void supersede(long customerId, UUID draftId) {
        if (current(customerId, draftId) != null) db.find(ChatDraft.class, draftId.toString()).proposal = null;
    }

    public ReservationCreationService.Result confirm(long customerId, UUID draftId, String key) {
        return creation.confirmDraft(customerId, key, draftId, customer -> consume(draftId, customer));
    }

    private ReservationCreationService.CheckedRequest consume(UUID draftId, UserResponse customer) {
        var row = db.find(ChatDraft.class, draftId.toString(), LockModeType.PESSIMISTIC_WRITE);
        if (row == null || row.customerId != customer.id()) {
            throw new ResourceNotFoundException("DRAFT_NOT_FOUND", "Draft not found");
        }
        if (row.proposal == null || !row.expiresAt.isAfter(LocalDateTime.ofInstant(clock.instant(), ZoneOffset.UTC))) {
            throw new ApiException(HttpStatus.GONE, "DRAFT_EXPIRED", "Draft expired or already used");
        }
        if (customer.fullName() == null || customer.fullName().isBlank()) {
            throw new ValidationException("Incomplete profile", Map.of("contactName", "Required"));
        }
        if (customer.phone() == null || customer.phone().isBlank()) {
            throw new ValidationException("Incomplete profile", Map.of("contactPhone", "Required"));
        }

        var draft = json.readValue(row.proposal, Draft.class);
        row.proposal = null; // Rolled back together with the booking if any recheck fails.
        var items = draft.items().stream().map(item -> new ReservationCreateRequest.Item(
                BigDecimal.valueOf(item.menuItemId()), BigDecimal.valueOf(item.quantity()), item.unitPrice(), null)).toList();
        var request = new ReservationCreateRequest(BigDecimal.valueOf(draft.table().id()),
                draft.startTime().format(DateTimeFormatter.ISO_OFFSET_DATE_TIME), BigDecimal.valueOf(draft.partySize()),
                customer.fullName(), customer.phone(), null, items, draft.estimatedTotal());
        return new ReservationCreationService.CheckedRequest(request, () -> {
            // Pricing holds the item locks until commit. Compare against what the guest actually saw.
            for (var item : draft.items()) {
                var current = menu.getPublicItem(item.menuItemId());
                if (!ChatMenu.sameAllergens(item, current.allergensDeclared(), current.allergens())) {
                    throw new ConflictException("ALLERGENS_CHANGED", "Allergen information changed. Review the menu with staff.");
                }
            }
            if (!row.expiresAt.isAfter(LocalDateTime.ofInstant(clock.instant(), ZoneOffset.UTC))) {
                throw new ApiException(HttpStatus.GONE, "DRAFT_EXPIRED", "Draft expired");
            }
        });
    }
}
