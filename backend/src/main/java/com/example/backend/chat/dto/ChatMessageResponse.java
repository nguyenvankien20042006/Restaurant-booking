package com.example.backend.chat.dto;

import com.example.backend.booking.dto.AvailabilityResponse;
import com.example.backend.booking.dto.ReservationResponse.Summary;
import com.example.backend.menu.entity.MenuAllergen;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record ChatMessageResponse(UUID sessionId, String language, String reply, boolean fallback,
                                  List<MenuCard> cards, BookingForm bookingForm,
                                  AvailabilityResponse availability, Draft draft, List<Summary> reservations,
                                  Intent intent, List<String> quickReplies, boolean handoffToStaff,
                                  HandoffInfo handoffInfo, List<Action> actions, List<MenuCard> cart,
                                  List<OrderGuide> orderGuides, boolean llmUnavailable) {

    public enum Intent { MENU, BOOKING, LOOKUP, FAQ, CHITCHAT, HANDOFF, OUT_OF_SCOPE, HELP }
    public enum Action { OPEN_BOOKING_FORM, OPEN_MY_RESERVATIONS, LOGIN_REQUIRED, CONFIRM_DRAFT }
    public record HandoffInfo(String reason, String hotline, String email) {}
    public record OrderGuide(String code, String statusText, boolean canEditItems, boolean canCancel,
                             OffsetDateTime changeDeadline, String url) {}

    public ChatMessageResponse {
        if (reply.length() > 900) reply = reply.substring(0, 899) + "…";
        cards = List.copyOf(cards);
        quickReplies = List.copyOf(quickReplies);
        actions = List.copyOf(actions);
    }

    public record Draft(UUID draftId, OffsetDateTime expiresAt, OffsetDateTime startTime,
                        AvailabilityResponse.Table table, int partySize, List<MenuCard> items,
                        BigDecimal estimatedTotal) {}

    public record MenuCard(long menuItemId, String name, BigDecimal unitPrice, int servingSize,
                           int quantity, BigDecimal total, List<MenuAllergen> allergens,
                           Boolean allergensDeclared, String nameVi, String imageUrl, String description,
                           String tags, Integer spicyLevel, Boolean vegetarian, Long orderCount) {}

    public record BookingForm(String url, LocalDate date, LocalTime time, Integer partySize) {}
}
