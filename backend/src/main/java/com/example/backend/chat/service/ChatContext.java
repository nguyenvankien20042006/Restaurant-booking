package com.example.backend.chat.service;

import com.example.backend.chat.dto.ChatMessageResponse.Intent;
import com.example.backend.menu.entity.MenuAllergen;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Set;

record ChatContext(boolean english, Intent intent, BigDecimal budget, Boolean vegetarian,
                   Spice spice, Set<MenuAllergen> excluded, boolean unknownExclusion,
                   Integer partySize, LocalDate date, LocalTime time, Boolean evening) {
    enum Spice { ANY, NONE, MILD, SPICY }

    ChatContext withIntent(Intent value) {
        return new ChatContext(english, value, budget, vegetarian, spice, excluded, unknownExclusion,
                partySize, date, time, evening);
    }

    ChatContext withSlot(LocalDateTime start) {
        return new ChatContext(english, intent, budget, vegetarian, spice, excluded, unknownExclusion,
                partySize, start.toLocalDate(), start.toLocalTime(), evening);
    }

    static ChatContext empty() {
        return new ChatContext(false, Intent.HELP, null, null, Spice.ANY, Set.of(), false, null, null, null, false);
    }
}
