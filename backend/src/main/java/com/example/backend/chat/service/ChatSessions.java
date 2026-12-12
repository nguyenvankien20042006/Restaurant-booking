package com.example.backend.chat.service;

import org.springframework.stereotype.Component;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.function.UnaryOperator;

@Component
public class ChatSessions {

    private static final Duration SESSION_TTL = Duration.ofMinutes(30);
    private static final Duration MINUTE = Duration.ofMinutes(1);
    private static final Duration DAY = Duration.ofDays(1);
    private static final int MAX_SESSIONS = 2_048;
    private static final int MAX_TRACKED_IPS = 4_096;

    private final Map<UUID, Session> sessions = new HashMap<>();
    private final Map<String, ArrayDeque<Instant>> traffic = new HashMap<>();

    synchronized Session update(UUID id, UUID owner, Instant now, UnaryOperator<ChatContext> change) {
        sessions.values().removeIf(session -> !session.expiresAt().isAfter(now));
        Session previous = sessions.get(id);
        if (id != null && (previous == null || !previous.owner().equals(owner))) return null;
        if (previous == null && sessions.size() >= MAX_SESSIONS) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Chat is temporarily busy");
        }
        UUID sessionId = previous == null ? UUID.randomUUID() : id;
        var context = change.apply(previous == null ? ChatContext.empty() : previous.context());
        var session = new Session(sessionId, owner, context, now.plus(SESSION_TTL));
        sessions.put(sessionId, session);
        return session;
    }

    public synchronized boolean delete(UUID id, UUID owner, Instant now) {
        sessions.values().removeIf(session -> !session.expiresAt().isAfter(now));
        Session session = sessions.get(id);
        if (session == null || !session.owner().equals(owner)) return false;
        sessions.remove(id);
        return true;
    }

    public synchronized long retryAfterSeconds(String ip, Instant now) {
        Instant yesterday = now.minus(DAY);
        traffic.values().removeIf(history -> !history.getLast().isAfter(yesterday));
        var history = traffic.get(ip);
        if (history == null) {
            if (traffic.size() >= MAX_TRACKED_IPS) return 60;
            history = new ArrayDeque<>();
            traffic.put(ip, history);
        }
        while (!history.isEmpty() && !history.getFirst().isAfter(yesterday)) history.removeFirst();

        var minuteAgo = now.minus(MINUTE);
        var recent = history.stream().filter(event -> event.isAfter(minuteAgo)).toList();
        long minuteWait = recent.size() >= 10 ? secondsUntil(now, recent.get(0).plus(MINUTE)) : 0;
        long dayWait = history.size() >= 100 ? secondsUntil(now, history.getFirst().plus(DAY)) : 0;
        long wait = Math.max(minuteWait, dayWait);
        if (wait == 0) history.addLast(now);
        return wait;
    }

    private static long secondsUntil(Instant now, Instant ends) {
        return Duration.between(now, ends).plusNanos(999_999_999).toSeconds();
    }

    record Session(UUID id, UUID owner, ChatContext context, Instant expiresAt) {}
}
