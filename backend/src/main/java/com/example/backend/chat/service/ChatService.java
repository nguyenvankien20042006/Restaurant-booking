package com.example.backend.chat.service;

import com.example.backend.booking.dto.AvailabilityResponse;
import com.example.backend.booking.service.AvailabilityService;
import com.example.backend.booking.service.BookingTimePolicy;
import com.example.backend.booking.service.ReservationReadService;
import com.example.backend.chat.dto.ChatMessageRequest;
import com.example.backend.chat.dto.ChatMessageResponse.BookingForm;
import com.example.backend.chat.dto.ChatMessageResponse.MenuCard;
import com.example.backend.chat.dto.ChatMessageResponse;
import com.example.backend.common.exception.BusinessRuleException;
import com.example.backend.common.exception.ValidationException;
import com.example.backend.menu.dto.MenuItemResponse;
import com.example.backend.menu.service.MenuItemService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@Profile("!health")
public class ChatService {

    static final ZoneId RESTAURANT_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private final MenuItemService menu;
    private final ChatSessions sessions;
    private final LlmAssistantClient llmClient;
    private final AvailabilityService availability;
    private final BookingTimePolicy times;
    private final ReservationReadService reservations;
    private final ChatDraftService drafts;

    public ChatMessageResponse reply(ChatMessageRequest input, String owner, Long customerId) {
        var session = sessions.update(input.sessionId(), owner, input.message());
        if (input.tableId() != null || !input.items().isEmpty()) {
            return booking(session, input, customerId);
        }
        return switch (session.context().intent()) {
            case MENU -> recommendOrFallback(session);
            case BOOKING -> booking(session, input, customerId);
            case LOOKUP -> lookup(session, customerId);
            case HELP -> helpReply(session, input, customerId);
        };
    }

    private ChatMessageResponse helpReply(ChatSessions.Session session, ChatMessageRequest input, Long customerId) {
        String lang = session.context().english() ? "en" : "vi";
        var intent = llmClient.generateReply(PiiSanitizer.sanitize(input.message()), session.history(), lang);
        // Model text never becomes a card, a booking command, or user-facing factual content.
        return switch (intent.orElse("")) {
            case "MENU" -> recommendOrFallback(session);
            case "BOOKING" -> booking(session, input, customerId);
            case "LOOKUP" -> lookup(session, customerId);
            case "HELP" -> response(session, "Bạn muốn xem thực đơn, tìm bàn hay tra cứu đơn?",
                    "Would you like the menu, available tables or your reservations?", false, List.of(), null);
            default -> response(session, "Trợ lý tạm thời gián đoạn. Bạn có thể dùng biểu mẫu đặt bàn.",
                    "The assistant is unavailable. Please use the booking form.", true, List.of(), form(session));
        };
    }

    private ChatMessageResponse lookup(ChatSessions.Session session, Long customerId) {
        if (customerId == null) {
            return response(session, "Vui lòng đăng nhập để xem đơn của bạn.",
                    "Please sign in to view your reservations.", true, List.of(), null);
        }
        var upcoming = reservations.upcoming(customerId, times.now());
        boolean en = session.context().english();
        String reply = upcoming.isEmpty()
                ? (en ? "You have no upcoming reservations." : "Bạn chưa có đơn sắp tới.")
                : (en ? "Your upcoming reservations." : "Các đơn sắp tới của bạn.");
        return new ChatMessageResponse(session.id(), en ? "en" : "vi", reply, false, List.of(),
                null, null, null, upcoming);
    }

    private ChatMessageResponse recommendOrFallback(ChatSessions.Session session) {
        try {
            return recommend(session);
        } catch (DataAccessException exception) {
            return response(session, "Tạm thời không đọc được thực đơn. Bạn có thể chuẩn bị thông tin đặt bàn.",
                    "The menu is temporarily unavailable. You can prepare your reservation details.",
                    true, List.of(), form(session));
        }
    }

    private ChatMessageResponse recommend(ChatSessions.Session session) {
        var context = session.context();
        if (context.unknownExclusion()) {
            return response(session, "Tôi chưa xác định được điều kiện loại trừ. Hãy xác nhận thành phần với nhà hàng.",
                    "I couldn't identify all exclusions. Please confirm ingredients with the restaurant.", true, List.of(), null);
        }

        var cards = eligible(context)
                .map(item -> cardFor(item, context, context.partySize() == null ? 1
                        : (context.partySize() + item.servingSize() - 1) / item.servingSize()))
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

    private Stream<MenuItemResponse> eligible(ChatContext context) {
        if (context.unknownExclusion()) return Stream.empty();
        return menu.listPublicItems(null, null, null, context.budget(), context.vegetarian(), context.excluded())
                .stream().filter(MenuItemResponse::orderable)
                .filter(item -> switch (context.spice()) {
                    case NONE -> item.spicyLevel() == 0;
                    case MILD -> item.spicyLevel() <= 1;
                    case SPICY -> item.spicyLevel() >= 2;
                    case ANY -> true;
                });
    }

    private static MenuCard cardFor(MenuItemResponse item, ChatContext context, int quantity) {
        String name = context.english() && item.nameEn() != null && !item.nameEn().isBlank() ? item.nameEn() : item.nameVi();
        return new MenuCard(item.id(), name, item.price(), item.servingSize(), quantity,
                item.price().multiply(BigDecimal.valueOf(quantity)), item.allergens());
    }

    private static BookingForm form(ChatSessions.Session session) {
        var context = session.context();
        var date = context.date() == null || context.date().isBefore(session.today()) ? null : context.date();
        return new BookingForm("#booking-form", date, context.time(), context.partySize());
    }

    private ChatMessageResponse booking(ChatSessions.Session session, ChatMessageRequest input, Long customerId) {
        var form = form(session);
        boolean en = session.context().english();
        var missing = new ArrayList<String>();
        if (form.date() == null) missing.add(en ? "date" : "ngày");
        if (form.time() == null) missing.add(en ? "time" : "giờ");
        if (form.partySize() == null) missing.add(en ? "party size" : "số khách");
        if (!missing.isEmpty()) {
            String fields = String.join(", ", missing);
            return response(session, "Bạn cho biết thêm " + fields + " nhé?",
                    "Could you provide the " + fields + "?", true, List.of(), form);
        }

        AvailabilityResponse slot;
        try {
            slot = availability.search(form.date().atTime(form.time()), form.partySize(), null);
        } catch (BusinessRuleException invalidSlot) {
            return response(session, "Khung giờ không hợp lệ. Bạn chọn ngày giờ khác nhé?",
                    "Invalid booking slot. Please choose another date or time.", true, List.of(),
                    new BookingForm(form.url(), null, null, form.partySize()));
        }
        var table = slot.tables().stream().filter(t -> input.tableId() == null || t.id() == input.tableId())
                .findFirst().orElse(null);
        if (table == null) {
            return new ChatMessageResponse(session.id(), en ? "en" : "vi",
                    en ? "No matching table. Choose another table or time." : "Không còn bàn phù hợp. Hãy đổi bàn hoặc giờ.",
                    true, List.of(), form, slot, null, List.of());
        }
        if (customerId == null) {
            return new ChatMessageResponse(session.id(), en ? "en" : "vi",
                    en ? "Please sign in to prepare a draft." : "Vui lòng đăng nhập để tạo nháp đặt bàn.",
                    true, List.of(), form, slot, null, List.of());
        }
        var items = selectedItems(input, session.context());
        var draft = drafts.propose(customerId, slot, table, items);
        return new ChatMessageResponse(session.id(), en ? "en" : "vi",
                en ? "Review and confirm this draft. No table is held yet."
                        : "Hãy kiểm tra và xác nhận nháp. Bàn chưa được giữ.",
                false, List.of(), form, slot, draft, List.of());
    }

    private List<MenuCard> selectedItems(ChatMessageRequest input, ChatContext context) {
        if (input.items().isEmpty()) return List.of();
        var catalog = eligible(context).toList();
        var seen = new HashSet<Long>();
        var cards = new ArrayList<MenuCard>();
        BigDecimal total = BigDecimal.ZERO;
        for (var selection : input.items()) {
            var item = catalog.stream().filter(i -> i.id() == selection.menuItemId()).findFirst()
                    .orElseThrow(() -> new ValidationException("Selected dish unavailable or incompatible"));
            if (!seen.add(item.id())) throw new ValidationException("Duplicate dish");
            var card = cardFor(item, context, selection.quantity());
            cards.add(card);
            total = total.add(card.total());
        }
        if (context.budget() != null && total.compareTo(context.budget()) > 0) {
            throw new ValidationException("Selected dishes exceed budget");
        }
        return cards;
    }

    private static ChatMessageResponse response(ChatSessions.Session session, String vi, String en,
                                                boolean fallback, List<MenuCard> cards, BookingForm form) {
        boolean english = session.context().english();
        return new ChatMessageResponse(session.id(), english ? "en" : "vi", english ? en : vi, fallback, cards, form, null, null, List.of());
    }
}
