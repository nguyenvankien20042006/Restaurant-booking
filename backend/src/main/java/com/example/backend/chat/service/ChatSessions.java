package com.example.backend.chat.service;

import com.example.backend.chat.dto.ChatMessageRequest;
import com.example.backend.common.config.RestaurantProperties;
import com.example.backend.chat.dto.ChatMessageResponse.Intent;
import com.example.backend.chat.dto.ChatMessageRequest.Selection;
import com.example.backend.chat.dto.ChatMessageResponse;
import com.example.backend.chat.service.LlmAssistantClient.TurnMessage;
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
    public State read(UUID id, String owner, String guest) {
        if (id == null) return State.empty();
        var row = db.find(ChatSession.class, id.toString());
        requireOwner(row, owner, guest);
        return json.readValue(row.stateJson, State.class);
    }

    // No network calls while holding the session lock. Re-read state after all tool calls.
    public ChatMessageResponse update(ChatMessageRequest input, String owner, String guest, ChatTools.Turn turn,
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
        if (context.intent() == Intent.BOOKING && ChatMessageParser.relative(text)) {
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
        // Discard legacy free text. Only server-generated intent labels may cross turns.
        var turns = new ArrayList<>(previous.safeHistory());
        if (context.intent() != Intent.HANDOFF && context.intent() != Intent.LOOKUP) {
            turns.add(new TurnMessage("user", "intent=" + context.intent().name()));
            if (turns.size() > 9) turns.remove(0);
        }

        if (id == null) id = UUID.randomUUID();
        var session = new Session(id, context, local.toLocalDate(), previous.cart());
        var result = handle.apply(session);
        var state = json.writeValueAsString(new State(context, turns, session.cart, result.cards().stream().map(ChatMessageResponse.MenuCard::menuItemId).toList()));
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

    record State(ChatContext context, List<TurnMessage> history, Cart cart, List<Long> shown) {
        List<TurnMessage> safeHistory() {
            return history.stream().filter(turn -> "user".equals(turn.role()) &&
                    java.util.Arrays.stream(Intent.values()).anyMatch(intent -> ("intent=" + intent).equals(turn.content())))
                    .limit(9).toList();
        }

        static State empty() {
            return new State(ChatContext.empty(), List.of(), null, List.of());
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
