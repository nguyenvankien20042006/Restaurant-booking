package com.example.backend.chat.dto;

import com.example.backend.menu.entity.MenuAllergen;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public record ChatMessageResponse(UUID sessionId, String language, String reply, boolean fallback,
                                  List<MenuCard> cards, BookingForm bookingForm) {

    public record MenuCard(long menuItemId, String name, BigDecimal unitPrice, int servingSize,
                           int quantity, BigDecimal total, List<MenuAllergen> allergens) {}

    public record BookingForm(String url, LocalDate date, LocalTime time, Integer partySize) {}
}
