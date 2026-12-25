package com.example.backend.chat.service;

import com.example.backend.chat.dto.ChatMessageRequest;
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

    @Transactional(readOnly = true)
    public State read(UUID id, String owner, String guest) {
        if (id == null) return State.empty();
        var row = db.find(ChatSession.class, id.toString());
        requireOwner(row, owner, guest);
        return json.readValue(row.stateJson, State.class);
    }

    // No network calls while holding the session lock. Re-read state after classification.
    public ChatMessageResponse update(ChatMessageRequest input, String owner, String guest, ModelHint hint,
                                      Function<Session, ChatMessageResponse> handle) {
        var id = input.sessionId();
        var row = id == null ? null : db.find(ChatSession.class, id.toString(), LockModeType.PESSIMISTIC_WRITE);
        if (id != null) requireOwner(row, owner, guest);
        var previous = row == null ? State.empty() : json.readValue(row.stateJson, State.class);
        var now = clock.instant();
        var local = LocalDateTime.ofInstant(now, ChatService.RESTAURANT_ZONE);
        var text = ChatMessageParser.normalize(input.message());
        var context = ChatMessageParser.parse(text, previous.context(), local, input.language(), hint);
        var turns = new ArrayList<>(previous.history());
        if (!ChatMessageParser.sensitive(text)) {
            turns.add(new TurnMessage("user", PiiSanitizer.sanitize(input.message())));
            if (turns.size() > 9) turns.remove(0);
        }

        if (id == null) id = UUID.randomUUID();
        var session = new Session(id, context, local.toLocalDate(), previous.cart());
        var result = handle.apply(session);
        var state = json.writeValueAsString(new State(context, turns, session.cart));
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

    record State(ChatContext context, List<TurnMessage> history, Cart cart) {
        static State empty() {
            return new State(ChatContext.empty(), List.of(), null);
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
