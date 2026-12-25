package com.example.backend.chat.service;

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

@Service
@Profile("!health")
@RequiredArgsConstructor
@Transactional
public class ChatSessions {

    private final EntityManager db;
    private final ObjectMapper json;
    private final Clock clock;

    public Session update(UUID id, String owner, String message) {
        var row = id == null ? null : owned(id, owner);
        var previous = row == null ? new State(ChatContext.empty(), List.of()) : json.readValue(row.stateJson, State.class);
        var now = clock.instant();
        var today = now.atZone(ChatService.RESTAURANT_ZONE).toLocalDate();
        var context = ChatMessageParser.parse(message, previous.context(), today);
        var turns = new ArrayList<>(previous.history());
        turns.add(new TurnMessage("user", PiiSanitizer.sanitize(message)));
        // Leave one slot for the current message on the next Gemini request.
        if (turns.size() > 9) turns.remove(0);
        var state = json.writeValueAsString(new State(context, turns));
        var expiresAt = LocalDateTime.ofInstant(now, ZoneOffset.UTC).plusMinutes(30);
        if (row == null) {
            id = UUID.randomUUID();
            db.persist(new ChatSession(id.toString(), owner, state, expiresAt));
        } else {
            row.stateJson = state;
            row.expiresAt = expiresAt;
        }
        return new Session(id, context, previous.history(), today);
    }

    public void delete(UUID id, String owner) {
        db.remove(owned(id, owner));
    }

    private ChatSession owned(UUID id, String owner) {
        var row = db.find(ChatSession.class, id.toString(), LockModeType.PESSIMISTIC_WRITE);
        if (row == null || !row.ownerKey.equals(owner) || !row.expiresAt.isAfter(utcNow())) {
            throw new ResourceNotFoundException("CHAT_SESSION_NOT_FOUND", "Chat session unavailable");
        }
        return row;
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

    record State(ChatContext context, List<TurnMessage> history) {}
    record Session(UUID id, ChatContext context, List<TurnMessage> history, LocalDate today) {}
}
