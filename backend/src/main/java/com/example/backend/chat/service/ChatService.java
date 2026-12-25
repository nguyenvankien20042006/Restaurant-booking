package com.example.backend.chat.service;

import com.example.backend.booking.dto.AvailabilityResponse;
import com.example.backend.booking.dto.ReservationResponse;
import com.example.backend.booking.service.AvailabilityService;
import com.example.backend.booking.service.BookingTimePolicy;
import com.example.backend.booking.service.ReservationReadService;
import com.example.backend.chat.dto.ChatMessageRequest;
import com.example.backend.chat.dto.ChatMessageResponse;
import com.example.backend.chat.dto.ChatMessageResponse.*;
import com.example.backend.chat.service.ChatSessions.Cart;
import com.example.backend.chat.service.ChatSessions.Session;
import com.example.backend.chat.service.RestaurantKnowledge.Topic;
import com.example.backend.common.config.RestaurantProperties;
import com.example.backend.common.exception.BusinessRuleException;
import com.example.backend.common.exception.ValidationException;
import com.example.backend.floor.service.FloorService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;

import static com.example.backend.chat.dto.ChatMessageResponse.Action.*;
import static com.example.backend.chat.dto.ChatMessageResponse.Intent.*;
import static com.example.backend.chat.service.ChatMessageParser.normalize;

@Service
@RequiredArgsConstructor
@Profile("!health")
public class ChatService {
    static final ZoneId RESTAURANT_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private final ChatMenu menu;
    private final ChatSessions sessions;
    private final LlmAssistantClient llmClient;
    private final AvailabilityService availability;
    private final BookingTimePolicy times;
    private final ReservationReadService reservations;
    private final ChatDraftService drafts;
    private final RestaurantKnowledge knowledge;
    private final FloorService floor;
    private final RestaurantProperties properties;

    public ChatMessageResponse reply(ChatMessageRequest input, String owner, Long customerId, String guest) {
        var state = sessions.read(input.sessionId(), owner, guest);
        String text = normalize(input.message());
        boolean en = ChatMessageParser.english(text, input.language(), state.context().english());
        boolean localOnly = ChatMessageParser.sensitive(text);
        var hint = localOnly ? null : classify(input.message(), state, en);
        return sessions.update(input, owner, guest, hint, session -> {
            var reply = new Reply(session, hint == null && !localOnly);
            if (customerId != null) reply.draft = drafts.current(customerId, session.cart.draftId());
            if (reply.draft != null) reply.cart = reply.draft.items();
            else if (!session.cart.items().isEmpty()) {
                try {
                    reply.cart = menu.selected(session.cart.items(), session.context);
                } catch (ValidationException stale) {
                    reply.fallback = true;
                }
            }
            if (!localOnly && reply.intent != LOOKUP && (input.items() != null || input.tableId() != null || input.areaId() != null
                    || ChatMenu.isEdit(text))) reply.intent = BOOKING;
            switch (reply.intent) {
                case FAQ -> faq(reply, text, hint);
                case CHITCHAT, HELP -> greet(reply, text, hint);
                case MENU -> recommend(reply);
                case BOOKING -> booking(reply, input, text, customerId);
                case LOOKUP -> lookup(reply, customerId);
                case HANDOFF, OUT_OF_SCOPE -> handoff(reply, text);
            }
            if (ChatMessageParser.allergy(text) || (reply.intent == MENU || reply.intent == BOOKING) &&
                    (session.context.unknownExclusion() || !session.context.excluded().isEmpty()
                            || session.context.spice() != ChatContext.Spice.ANY)) {
                reply.message = reply.message + (en
                        ? " Please confirm ingredients and allergy risks directly with staff before ordering."
                        : " Hãy xác nhận trực tiếp thành phần và nguy cơ dị ứng với nhân viên trước khi gọi món.");
            }
            return reply.build();
        });
    }

    private ModelHint classify(String message, ChatSessions.State state, boolean english) {
        try {
            return llmClient.generateReply(PiiSanitizer.sanitize(message), state.history(), english ? "en" : "vi")
                    .flatMap(ModelHint::parse).orElse(null);
        } catch (RuntimeException providerFailure) {
            // Provider errors may contain credentials or customer text. Use local rules without logging the payload.
            return null;
        }
    }

    private void greet(Reply r, String text, ModelHint hint) {
        if (text.contains("cam on") || text.contains("thank") || hint != null && hint.slot() == ModelHint.Slot.THANKS) {
            r.say("Rất vui được giúp bạn! Bạn còn cần mình xem gì cho bữa ăn ở Mộc không?",
                    "You're welcome! Is there anything else I can check for your visit?");
        } else {
            r.say("Chào bạn, mình là lễ tân trực tuyến của Mộc. Mình có thể tư vấn món, tìm bàn, tra đơn hoặc giải đáp về nhà hàng. Bạn cần gì hôm nay?",
                    "Welcome to Mộc! I can suggest dishes, find a table, check your bookings or answer questions about the restaurant. How can I help?");
        }
    }

    private void faq(Reply r, String text, ModelHint hint) {
        var topics = Topic.detect(text);
        if (topics.isEmpty() && hint != null) topics = hint.knowledgeTopics();
        boolean unknown = topics.isEmpty();
        var answers = new ArrayList<String>();
        for (var topic : topics) {
            var answer = knowledge.answer(topic, r.en);
            if (answer == null) unknown = true;
            else answers.add(answer);
        }
        if (unknown) {
            answers.add(r.en ? "I don't have official information on that yet. Please contact our staff."
                    : "Mình chưa có thông tin chính thức về nội dung này. Bạn liên hệ nhân viên Mộc giúp mình nhé.");
        }
        r.message = String.join(" ", answers);
        if (unknown || topics.contains(Topic.DEPOSIT) || topics.contains(Topic.INVOICE)) {
            r.handoff = knowledge.contact(r.en ? "Please verify this with reception." : "Bạn vui lòng xác nhận với lễ tân.", r.en);
        }
    }

    private void handoff(Reply r, String text) {
        if (ChatMessageParser.large(text)) {
            r.say("Với đoàn trên 20 khách, bạn vui lòng liên hệ lễ tân để sắp xếp chỗ ngồi.",
                    "For more than 20 guests, please contact reception to arrange seating.");
        } else if (ChatMessageParser.allergy(text) || text.contains("phan ve") || text.contains("anaphyla")) {
            r.say("Mình không thể bảo đảm món an toàn cho trường hợp dị ứng nặng. Vui lòng trao đổi trực tiếp với nhân viên.",
                    "I can't guarantee safety for severe allergies. Please speak directly with our staff.");
        } else if (r.intent == OUT_OF_SCOPE) {
            r.say("Mình chỉ hỗ trợ các câu hỏi về Mộc. Nếu bạn cần hỗ trợ thêm, vui lòng liên hệ lễ tân.",
                    "I can only help with questions about Mộc. Please contact reception for further assistance.");
        } else {
            r.say("Mình không thể xử lý yêu cầu này qua chat. Bạn vui lòng trao đổi trực tiếp với lễ tân Mộc.",
                    "I can't handle this request in chat. Please speak directly with Mộc's reception team.");
        }
        r.handoff = knowledge.contact(r.message, r.en);
    }

    private void recommend(Reply r) {
        var context = r.session.context;
        r.cards = menu.recommend(context);
        if (r.cards.isEmpty()) {
            r.fallback = true;
            r.say("Mình chưa tìm được món đáp ứng đủ yêu cầu từ dữ liệu thực đơn. Bạn muốn đổi tiêu chí không?",
                    "I couldn't verify a dish that meets all your preferences. Would you like to adjust them?");
        } else {
            var criteria = new ArrayList<String>();
            if (Boolean.TRUE.equals(context.vegetarian())) criteria.add(r.en ? "vegetarian" : "món chay");
            if (context.budget() != null) criteria.add(r.en ? "within budget" : "trong ngân sách");
            if (context.partySize() != null) criteria.add(context.partySize() + (r.en ? " guests" : " khách"));
            if (context.spice() != ChatContext.Spice.ANY) criteria.add(r.en ? "matching spice level" : "đúng độ cay");
            r.say("Mình gợi ý các món đang phục vụ. Mỗi lựa chọn đã tính theo khẩu phần",
                    "Here are available dishes. Each option is sized by serving");
            r.message += criteria.isEmpty() ? "." : " (" + String.join(", ", criteria) + ").";
        }
        r.chips = r.en ? List.of("Vegetarian dishes", "Not spicy food", "Find a table")
                : List.of("Món chay", "Món không cay", "Tìm bàn trống");
    }

    private void lookup(Reply r, Long customerId) {
        if (customerId == null) {
            r.actions.add(LOGIN_REQUIRED);
            r.say("Vui lòng đăng nhập để xem đơn của bạn.", "Please sign in to view your reservations.");
            return;
        }
        var now = times.now();
        r.orders = reservations.upcoming(customerId, now);
        r.actions.add(OPEN_MY_RESERVATIONS);
        for (var order : r.orders) {
            var deadline = times.customerChangeDeadline(order.startTime().toLocalDateTime());
            boolean editable = order.status().isUnseated() && !now.isAfter(deadline);
            String status = switch (order.status()) {
                case PENDING -> r.en ? "Awaiting reception approval" : "Đang chờ lễ tân duyệt";
                case CONFIRMED -> r.en ? "Approved by reception" : "Lễ tân đã duyệt";
                default -> order.status().name();
            };
            r.guides.add(new OrderGuide(order.code(), status, editable, editable,
                    ReservationResponse.atRestaurant(deadline), "/reservations/" + order.code()));
        }
        if (r.orders.isEmpty()) r.say("Bạn chưa có đơn sắp tới.", "You have no upcoming reservations.");
        else r.message = (r.en ? "Your upcoming reservations. " : "Các đơn sắp tới của bạn. ")
                + knowledge.answer(Topic.CHANGE, r.en);
    }

    private void booking(Reply r, ChatMessageRequest input, String text, Long customerId) {
        var s = r.session;
        var selected = menu.edit(input, text, s);
        if (selected == null) {
            r.say("Mình chưa xác định được món hoặc số lượng. Bạn chọn từ thực đơn nhé.",
                    "I couldn't match that dish or quantity. Please select it from the menu.");
            r.fallback = true;
            return;
        }
        try {
            r.cart = menu.selected(selected, s.context);
        } catch (ValidationException invalid) {
            if (input.items() != null) throw invalid;
            r.say("Món đã chọn không còn phù hợp. Bạn kiểm tra lại thực đơn nhé.",
                    "The selection no longer matches. Please review the menu.");
            r.fallback = true;
            return;
        }

        Long area = input.areaId();
        if (area == null && input.tableId() == null) {
            var areas = floor.listAreas(true);
            var match = areas.stream().filter(a -> text.contains(normalize(a.name()))).findFirst();
            if (match.isEmpty() && text.contains("garden")) {
                match = areas.stream().filter(a -> normalize(a.name()).equals("san vuon")).findFirst();
            }
            if (match.isPresent()) area = match.get().id();
            else if (text.matches(".*\\b(khu|area|garden|san vuon)\\b.*")) {
                r.say("Mình chưa tìm thấy khu vực đó. Bạn chọn khu vực khác nhé.",
                        "I couldn't match that seating area. Please choose another one.");
                r.fallback = true;
                return;
            } else area = s.cart.areaId();
        }
        Long requested = input.tableId();
        if (requested == null && java.util.Objects.equals(area, s.cart.areaId())
                && (r.draft == null || s.context.partySize() == null || r.draft.table().capacity() >= s.context.partySize())) {
            requested = s.cart.tableId();
        }
        var code = Pattern.compile("\\b(?:ban|table)\\s+([a-z]+[-_]?\\d+)\\b").matcher(text);
        if (code.find()) {
            String desired = code.group(1);
            var found = floor.listPublicTables(null, null).stream().filter(t -> normalize(t.code()).equals(desired)).findFirst();
            if (found.isEmpty()) {
                r.say("Mình chưa tìm thấy mã bàn này.", "I couldn't find that table code.");
                return;
            }
            requested = found.get().id();
            area = found.get().areaId();
        }

        var form = r.form;
        var missing = new ArrayList<String>();
        if (form.date() == null) missing.add(r.en ? "date" : "ngày");
        if (form.time() == null) missing.add(r.en ? "time" : "giờ");
        if (form.partySize() == null) missing.add(r.en ? "party size" : "số khách");
        if (!missing.isEmpty()) {
            replace(r, customerId, new Cart(area, requested, selected, null), null);
            String fields = String.join(", ", missing);
            r.say("Bạn cho mình xin thêm " + fields + " nhé?", "Could you tell me the " + fields + "?");
            r.chips = form.date() == null ? (r.en ? List.of("Today", "Tomorrow", "Saturday")
                    : List.of("Hôm nay", "Ngày mai", "Thứ bảy"))
                    : form.time() == null ? List.of("18:00", "19:00", "19:30")
                    : r.en ? List.of("2 guests", "4 guests", "6 guests") : List.of("2 khách", "4 khách", "6 khách");
            r.fallback = true;
            return;
        }
        var start = form.date().atTime(form.time());
        if (text.contains("tieng nua") || text.contains("gio nua") || text.matches(".*in \\d+ hours?.*")) {
            var rules = properties.booking();
            var earliest = times.now().plusMinutes(rules.minLeadTimeMinutes());
            if (start.isBefore(earliest)) start = earliest;
            var slot = start.toLocalDate().atTime(rules.openingTime());
            while (slot.isBefore(start)) slot = slot.plusMinutes(rules.slotStepMinutes());
            start = slot;
            r.form = new BookingForm(form.url(), slot.toLocalDate(), slot.toLocalTime(), form.partySize());
        }
        try {
            r.availability = availability.search(start, form.partySize(), area);
        } catch (BusinessRuleException invalid) {
            r.say("Khung giờ này không hợp lệ. Bạn chọn ngày giờ khác nhé?", "Please choose another date or time.");
            r.fallback = true;
            return;
        }
        Long tableId = requested;
        var table = r.availability.tables().stream().filter(t -> tableId == null || t.id() == tableId).findFirst().orElse(null);
        if (table == null) {
            r.say("Bàn bạn cần không còn trống. Bạn chọn bàn hoặc giờ khác nhé?",
                    "No matching table is available. Would another time or table work?");
            r.fallback = true;
            if (customerId == null) r.actions.add(LOGIN_REQUIRED);
            if (r.draft == null) s.cart = new Cart(area, null, selected, null);
            else r.cart = r.draft.items();
            return;
        }
        if (customerId == null) {
            s.cart = new Cart(area, table.id(), selected, null);
            r.actions.add(LOGIN_REQUIRED);
            r.say("Vui lòng đăng nhập để tạo nháp. Mình sẽ giữ thông tin trong phiên chat.",
                    "Please sign in to prepare a draft. I'll keep these details in this chat.");
            r.fallback = true;
            return;
        }
        var next = drafts.propose(customerId, r.availability, table, r.cart);
        replace(r, customerId, new Cart(area, table.id(), selected, next.draftId()), next);
        r.say("Mình đã cập nhật nháp. Bàn chưa được giữ. Bạn kiểm tra rồi bấm Xác nhận nhé.",
                "Your draft is ready. No table is held yet. Please check the details and tap Confirm.");
    }

    private void replace(Reply r, Long customerId, Cart cart, Draft draft) {
        if (r.draft != null) drafts.supersede(customerId, r.draft.draftId());
        r.session.cart = cart;
        r.draft = draft;
    }

    private static final class Reply {
        final Session session;
        final boolean en;
        final boolean unavailable;
        Intent intent;
        String message;
        boolean fallback;
        List<String> chips;
        List<MenuCard> cards = List.of();
        List<MenuCard> cart = List.of();
        List<ReservationResponse.Summary> orders = List.of();
        final List<OrderGuide> guides = new ArrayList<>();
        final List<Action> actions = new ArrayList<>();
        BookingForm form;
        AvailabilityResponse availability;
        Draft draft;
        HandoffInfo handoff;

        Reply(Session session, boolean unavailable) {
            this.session = session;
            var context = session.context;
            en = context.english();
            intent = context.intent();
            this.unavailable = unavailable;
            chips = en ? List.of("Show menu", "Find a table", "Opening hours", "My reservations")
                    : List.of("Thực đơn", "Tìm bàn trống", "Giờ mở cửa", "Đơn của tôi");
            var date = context.date();
            form = new BookingForm("#booking-form", date == null || date.isBefore(session.today) ? null : date,
                    context.time(), context.partySize());
        }

        void say(String vi, String english) {
            message = en ? english : vi;
        }

        ChatMessageResponse build() {
            if (draft != null) actions.add(CONFIRM_DRAFT);
            if (fallback || unavailable || intent == BOOKING) actions.add(OPEN_BOOKING_FORM);
            return new ChatMessageResponse(session.id, en ? "en" : "vi", message, fallback || unavailable, cards,
                    form, availability, draft, orders, intent, chips, handoff != null, handoff, actions, cart, guides, unavailable);
        }
    }
}
