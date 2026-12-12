package com.example.backend.chat.service;

import com.example.backend.chat.dto.ChatMessageResponse;
import com.example.backend.chat.dto.ChatMessageResponse.BookingForm;
import com.example.backend.chat.dto.ChatMessageResponse.MenuCard;
import com.example.backend.common.exception.ResourceNotFoundException;
import com.example.backend.menu.dto.MenuItemResponse;
import com.example.backend.menu.service.MenuItemService;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

@Service
@Profile("!health")
public class ChatService {

    private static final ZoneId RESTAURANT_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private final MenuItemService menu;
    private final ChatSessions sessions;
    private final LlmAssistantClient llmClient;

    public ChatService(MenuItemService menu, ChatSessions sessions, LlmAssistantClient llmClient) {
        this.menu = menu;
        this.sessions = sessions;
        this.llmClient = llmClient;
    }

    public ChatMessageResponse reply(String message, UUID sessionId, UUID owner, Instant now) {
        var today = LocalDate.ofInstant(now, RESTAURANT_ZONE);
        var session = sessions.update(sessionId, owner, now, context -> ChatMessageParser.parse(message, context, today));
        if (session == null) {
            throw new ResourceNotFoundException("CHAT_SESSION_NOT_FOUND", "Chat session unavailable");
        }
        return switch (session.context().intent()) {
            case MENU -> recommendOrFallback(session);
            case BOOKING -> bookingForm(session, today);
            case LOOKUP -> response(session, "Tra cứu đơn cần đăng nhập. Tính năng này đang được chuẩn bị.",
                    "Looking up reservations requires signing in. This feature is still being prepared.", true, List.of(), null);
            case HELP -> helpReply(session, message);
        };
    }

    private ChatMessageResponse helpReply(ChatSessions.Session session, String message) {
        String lang = session.context().english() ? "en" : "vi";
        var llmReply = llmClient.generateReply(message, List.of(), lang);
        if (llmReply.isPresent()) {
            return new ChatMessageResponse(session.id(), lang, llmReply.get(), false, List.of(), null);
        }
        return response(session, "Bạn muốn xem thực đơn, gợi ý món hay chuẩn bị đặt bàn?",
                "Would you like the menu, dish suggestions, or help preparing a reservation?", false, List.of(), null);
    }

    private ChatMessageResponse recommendOrFallback(ChatSessions.Session session) {
        try {
            return recommend(session);
        } catch (DataAccessException exception) {
            return response(session, "Tạm thời không đọc được thực đơn. Bạn có thể chuẩn bị thông tin đặt bàn.",
                    "The menu is temporarily unavailable. You can prepare your reservation details.",
                    true, List.of(), new BookingForm("#booking-form", null, null, session.context().partySize()));
        }
    }

    private ChatMessageResponse recommend(ChatSessions.Session session) {
        var context = session.context();
        if (context.unknownExclusion()) {
            return response(session, "Tôi chưa xác định được điều kiện loại trừ. Hãy xác nhận thành phần với nhà hàng.",
                    "I couldn't identify all exclusions. Please confirm ingredients with the restaurant.", true, List.of(), null);
        }

        var cards = menu.listPublicItems(null, null, null, context.budget(), context.vegetarian(), context.excluded())
                .stream()
                .filter(MenuItemResponse::orderable)
                .filter(item -> switch (context.spice()) {
                    case NONE -> item.spicyLevel() == 0;
                    case MILD -> item.spicyLevel() <= 1;
                    case SPICY -> item.spicyLevel() >= 2;
                    case ANY -> true;
                })
                .map(item -> cardFor(item, context))
                .filter(card -> context.budget() == null || card.total().compareTo(context.budget()) <= 0)
                .sorted(Comparator.comparing(MenuCard::total).thenComparing(MenuCard::menuItemId))
                .limit(3)
                .toList();
        if (cards.isEmpty()) {
            return response(session, "Chưa có món phù hợp. Nếu bạn cần tránh chất dị ứng, hãy xác nhận thành phần với nhà hàng.",
                    "No dishes match. If you have an allergy, please confirm ingredients with the restaurant.", true, cards, null);
        }
        if (!context.excluded().isEmpty()) {
            return response(session, "Mỗi thẻ là một lựa chọn theo dữ liệu đã khai báo. Hãy xác nhận thành phần với nhà hàng nếu bạn bị dị ứng.",
                    "Each card is one option based on declared ingredients. If you have an allergy, confirm ingredients with the restaurant.",
                    false, cards, null);
        }
        return response(session, "Đây là các món có thể đặt trước. Mỗi thẻ là một lựa chọn.",
                "These dishes can be pre-ordered. Each card is one option.", false, cards, null);
    }

    private static MenuCard cardFor(MenuItemResponse item, ChatContext context) {
        String name = context.english() && item.nameEn() != null && !item.nameEn().isBlank() ? item.nameEn() : item.nameVi();
        int quantity = context.partySize() == null ? 1 : (context.partySize() + item.servingSize() - 1) / item.servingSize();
        return new MenuCard(item.id(), name, item.price(), item.servingSize(), quantity,
                item.price().multiply(BigDecimal.valueOf(quantity)), item.allergens());
    }

    private static ChatMessageResponse bookingForm(ChatSessions.Session session, LocalDate today) {
        var context = session.context();
        var date = context.date() == null || context.date().isBefore(today) ? null : context.date();
        var form = new BookingForm("#booking-form", date, context.time(), context.partySize());
        if (date == null || form.time() == null || form.partySize() == null) {
            return response(session, "Bạn muốn đến ngày nào, lúc mấy giờ và có bao nhiêu khách? Điền các mục còn thiếu trong biểu mẫu.",
                    "What date, time, and party size would you like? Fill in the missing fields in the form.", true, List.of(), form);
        }
        return response(session, "Tôi đã điền thông tin vào biểu mẫu. Chưa có xác nhận bàn trống hoặc đơn đặt bàn.",
                "I filled in the form. Availability and a reservation have yet to be confirmed.", true, List.of(), form);
    }

    private static ChatMessageResponse response(ChatSessions.Session session, String vi, String en,
                                                boolean fallback, List<MenuCard> cards, BookingForm form) {
        boolean english = session.context().english();
        return new ChatMessageResponse(session.id(), english ? "en" : "vi", english ? en : vi, fallback, cards, form);
    }
}
