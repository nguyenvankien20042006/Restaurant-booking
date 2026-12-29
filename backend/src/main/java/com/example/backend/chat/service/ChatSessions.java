package com.example.backend.chat.service;

import com.example.backend.chat.dto.ChatMessageRequest;
import com.example.backend.common.config.RestaurantProperties;
import com.example.backend.chat.dto.ChatMessageResponse.Intent;
import com.example.backend.chat.dto.ChatMessageRequest.Selection;
import com.example.backend.chat.dto.ChatMessageResponse;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.example.backend.common.exception.ResourceNotFoundException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;

@Service
@Profile("!health")
@RequiredArgsConstructor
@Transactional
public class ChatSessions {

    private final EntityManager db;
    private final ObjectMapper json;
    private final Clock clock;
    private final ChatDraftService drafts;
    private final RestaurantProperties properties;

    @Transactional(readOnly = true)
    State read(UUID id, String owner, String guest) {
        if (id == null) return State.empty();
        var row = db.find(ChatSession.class, id.toString());
        requireOwner(row, owner, guest);
        return json.readValue(row.stateJson, State.class);
    }

    // No network calls while holding the session lock. Re-read state after all tool calls.
    ChatMessageResponse update(ChatMessageRequest input, String owner, String guest, ChatTools.Turn turn,
                               Function<Session, ChatMessageResponse> handle) {
        var id = input.sessionId();
        var row = id == null ? null : db.find(ChatSession.class, id.toString(), LockModeType.PESSIMISTIC_WRITE);
        if (id != null) requireOwner(row, owner, guest);
        var previous = row == null ? State.empty() : json.readValue(row.stateJson, State.class);
        var now = clock.instant();
        var local = LocalDateTime.ofInstant(now, ChatService.RESTAURANT_ZONE);
        var text = ChatMessageParser.normalize(input.message());
        var parsed = ChatMessageParser.parse(input.message(), previous.context(), local, input.language(), null);
        boolean edit = parsed.intent() != Intent.HANDOFF && parsed.intent() != Intent.LOOKUP
                && (input.items() != null || input.tableId() != null || input.areaId() != null || ChatMenu.isEdit(input.message()));
        boolean dishNameEdit = edit && !text.contains(",") && !ChatMessageParser.allergy(text)
                && (ChatMenu.isEdit(input.message()) || (input.items() != null && text.matches("^(?:them|add|cap nhat|update)\\b.*")));
        var context = !edit ? parsed
                : dishNameEdit
                ? new ChatContext(parsed.english(), Intent.BOOKING,
                        previous.context().budget(), previous.context().vegetarian(), previous.context().spice(),
                        previous.context().excluded(), previous.context().unknownExclusion(),
                        parsed.partySize(), parsed.date(), parsed.time(), parsed.evening())
                : parsed.withIntent(Intent.BOOKING);
        if (context.intent() == Intent.BOOKING && ChatMessageParser.relative(text)
                && context.date() != null && context.time() != null) {
            var rules = properties.booking();
            var earliest = local.plusMinutes(rules.minLeadTimeMinutes());
            var start = context.date().atTime(context.time());
            if (start.isBefore(earliest)) start = earliest;
            var slot = start.toLocalDate().atTime(rules.openingTime());
            if (rules.slotStepMinutes() <= 0) throw new IllegalStateException("Invalid booking slot interval");
            while (slot.isBefore(start)) slot = slot.plusMinutes(rules.slotStepMinutes());
            context = context.withSlot(slot);
        }
        if (turn != null) context = turn.merge(context, previous);
        if (id == null) id = UUID.randomUUID();
        var session = new Session(id, context, local.toLocalDate(), previous.cart());
        var result = handle.apply(session);
        var shown = result.cards().stream().map(ChatMessageResponse.MenuCard::menuItemId).toList();
        var recent = new ArrayList<>(previous.recentContext());
        if (context.intent() != Intent.HANDOFF && context.intent() != Intent.LOOKUP && !result.handoffToStaff()
                && (turn == null || !turn.lookup) && PiiSanitizer.safeForModel(input.message()) && PiiSanitizer.safeForModel(result.reply())) {
            recent.add(new Exchange(summary(input.message(), 160), summary(result.reply(), 220), shown));
        }
        var state = json.writeValueAsString(new State(context, session.cart, shown, recent));
        var expiry = LocalDateTime.ofInstant(now, ZoneOffset.UTC).plusMinutes(30);
        if (row == null) {
            db.persist(new ChatSession(id.toString(), owner, state, expiry));
        } else {
            row.ownerKey = owner; // Only the guest cookie holder can resume after sign-in.
            row.stateJson = state;
            row.expiresAt = expiry;
        }
        return result;
    }

    public void delete(UUID id, String owner) {
        var row = db.find(ChatSession.class, id.toString(), LockModeType.PESSIMISTIC_WRITE);
        requireOwner(row, owner, null);
        var cart = json.readValue(row.stateJson, State.class).cart();
        if (cart != null && cart.draftId() != null && owner.startsWith("user:")) {
            drafts.supersede(Long.parseLong(owner.substring(5)), cart.draftId());
        }
        db.remove(row);
    }

    private void requireOwner(ChatSession row, String owner, String guest) {
        if (row == null || !(row.ownerKey.equals(owner) || row.ownerKey.equals(guest))
                || !row.expiresAt.isAfter(utcNow())) {
            throw new ResourceNotFoundException("CHAT_SESSION_NOT_FOUND", "Chat session unavailable");
        }
    }

    @Scheduled(fixedDelay = 60_000)
    public void clearExpired() {
        var now = utcNow();
        db.createQuery("delete from ChatSession where expiresAt <= :now").setParameter("now", now).executeUpdate();
        // Keep only ID and ownership for 404/410. Successful replay lives in idempotency_keys.
        db.createQuery("update ChatDraft set proposal = null where expiresAt <= :now and proposal is not null")
                .setParameter("now", now).executeUpdate();
    }

    private LocalDateTime utcNow() {
        return LocalDateTime.ofInstant(clock.instant(), ZoneOffset.UTC);
    }

    private static String summary(String text, int limit) {
        String clean = PiiSanitizer.sanitize(text).replaceAll("\\s+", " ");
        if (clean.length() <= limit) return clean;
        return clean.substring(0, Character.isHighSurrogate(clean.charAt(limit - 1)) ? limit - 1 : limit);
    }

    record Exchange(String guest, String assistant, List<Long> cards) {
        boolean valid() {
            return PiiSanitizer.safeForModel(guest) && PiiSanitizer.safeForModel(assistant) && guest.length() <= 160 && assistant.length() <= 220
                    && cards != null && cards.size() <= 12;
        }
    }

    // Never promote legacy history (including arbitrary free text) into the prompt.
    @JsonIgnoreProperties("history")
    record State(ChatContext context, Cart cart, List<Long> shown, List<Exchange> recentContext) {
        State {
            if (recentContext == null) recentContext = List.of();
            recentContext = recentContext.stream().skip(Math.max(0, recentContext.size() - 5))
                    .filter(turn -> turn != null && turn.valid()).toList();
        }

        static State empty() {
            return new State(ChatContext.empty(), null, List.of(), List.of());
        }
    }

    record Cart(Long areaId, Long tableId, List<Selection> items, UUID draftId) {}

    static final class Session {
        final UUID id;
        final ChatContext context;
        final LocalDate today;
        Cart cart;

        Session(UUID id, ChatContext context, LocalDate today, Cart cart) {
            this.id = id;
            this.context = context;
            this.today = today;
            this.cart = cart == null ? new Cart(null, null, List.of(), null) : cart;
        }
    }
}
