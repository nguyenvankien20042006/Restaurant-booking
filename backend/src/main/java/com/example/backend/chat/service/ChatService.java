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
import com.example.backend.common.exception.BusinessRuleException;
import com.example.backend.common.exception.ValidationException;
import com.example.backend.floor.service.FloorService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

import static com.example.backend.chat.dto.ChatMessageResponse.Action.*;
import static com.example.backend.chat.dto.ChatMessageResponse.Intent.*;
import static com.example.backend.chat.service.ChatMessageParser.normalize;

@Service
@Slf4j
@RequiredArgsConstructor
@Profile("!health")
public class ChatService {
    static final ZoneId RESTAURANT_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private final ChatMenu menu;
    private final ChatTools tools;
    private final ChatSessions sessions;
    private final LlmAssistantClient llmClient;
    private final AvailabilityService availability;
    private final BookingTimePolicy times;
    private final ReservationReadService reservations;
    private final ChatDraftService drafts;
    private final RestaurantKnowledge knowledge;
    private final FloorService floor;

    public ChatMessageResponse reply(ChatMessageRequest input, String owner, Long customerId, String guest) {
        long start = System.nanoTime();
        ChatTools.Turn attempt = null;
        ChatMessageResponse result = null;
        try {
            var state = sessions.read(input.sessionId(), owner, guest);
            String text = normalize(input.message());
            boolean en = ChatMessageParser.english(text, input.language(), state.context().english());
            boolean localOnly = ChatMessageParser.sensitive(text) || ChatMessageParser.classify(text) == LOOKUP
                    || ChatMessageParser.isFilterReset(text) || input.items() != null || input.tableId() != null
                    || input.areaId() != null || PiiSanitizer.requiresLocalProcessing(input.message());
            if (!localOnly) attempt = tools.new Turn(state, customerId, input);
            var turn = localOnly ? null : generate(input, attempt, en);
            result = respond(input, owner, customerId, guest, state, text, en, localOnly, turn);
            return result;
        } finally {
            // Never pass input, identifiers, tool arguments or provider text to the logger.
            log.info("intent={} lang={} toolCalls={} cardsCount={} comboUsed={} fallback={} llmUnavailable={} handoff={} latencyMs={}",
                    result == null ? "ERROR" : result.intent(), result == null ? "und" : result.language(),
                    attempt == null ? 0 : attempt.toolCalls, result == null ? 0 : result.cards().size(),
                    attempt != null && attempt.combo != null, result != null && result.fallback(),
                    result != null && result.llmUnavailable(), result != null && result.handoffToStaff(),
                    (System.nanoTime() - start) / 1_000_000);
        }
    }

    private ChatMessageResponse respond(ChatMessageRequest input, String owner, Long customerId, String guest,
                                        ChatSessions.State state, String text, boolean en, boolean localOnly,
                                        ChatTools.Turn turn) {
        return sessions.update(input, owner, guest, turn, session -> {
            var reply = new Reply(session, turn == null && !localOnly);
            if (customerId != null) reply.draft = drafts.current(customerId, session.cart.draftId());
            boolean cleared = false;
            if (!session.cart.items().isEmpty()) {
                try {
                    reply.cart = menu.selected(session.cart.items(), session.context, false);
                    if (reply.draft != null && !ChatMenu.sameSelection(reply.draft.items(), reply.cart)) {
                        throw new ValidationException("Draft menu changed");
                    }
                } catch (ValidationException stale) {
                    replace(reply, customerId, new Cart(session.cart.areaId(), session.cart.tableId(), List.of(), null), null);
                    reply.cart = List.of();
                    reply.fallback = true;
                    cleared = true;
                }
            }
            var originalDraft = reply.draft;
            if (turn != null && !turn.stale) {
                applyTools(turn, reply, customerId, cleared, text);
            } else switch (reply.intent) {
                case FAQ -> faq(reply, text);
                case CHITCHAT, HELP -> greet(reply, text);
                case MENU -> recommend(reply, text, state.context());
                case BOOKING -> {
                    if (cleared) {
                        reply.say("Bạn kiểm tra lại món trước khi tạo nháp mới nhé.", "Please review the menu before making a new draft.");
                    } else {
                        booking(reply, input, text, customerId);
                    }
                    // A failed revision must not leave an older proposal confirmable in another tab.
                    if (originalDraft != null && originalDraft.equals(reply.draft)) {
                        replace(reply, customerId, new Cart(session.cart.areaId(), null, session.cart.items(), null), null);
                    }
                }
                case LOOKUP -> lookup(reply, customerId);
                case HANDOFF, OUT_OF_SCOPE -> {
                    if (ChatMessageParser.large(text) || ChatMessageParser.foodRisk(text)) {
                        replace(reply, customerId, new Cart(session.cart.areaId(), null, session.cart.items(), null), null);
                    }
                    handoff(reply, text);
                }
            }
            if (originalDraft != null && originalDraft.equals(reply.draft)
                    && (!java.util.Objects.equals(reply.form.date(), originalDraft.startTime().toLocalDate())
                    || !java.util.Objects.equals(reply.form.time(), originalDraft.startTime().toLocalTime())
                    || !java.util.Objects.equals(reply.form.partySize(), originalDraft.partySize()))) {
                replace(reply, customerId, new Cart(session.cart.areaId(), null, session.cart.items(), null), null);
            }
            if (cleared) {
                reply.message = (en ? "The previous selection was cleared because it could not be verified. "
                        : "Mình đã bỏ lựa chọn cũ vì không xác minh được món còn phù hợp. ") + reply.message;
            }
            boolean foodSelection = (reply.intent == MENU || reply.intent == BOOKING)
                    && (!session.context.excluded().isEmpty() || session.context.unknownExclusion()
                    || session.context.spice() != ChatContext.Spice.ANY);
            if ((reply.intent != HANDOFF || turn != null && turn.menuRead) && (ChatMessageParser.foodRisk(text) || foodSelection
                    || ChatMessageParser.allergy(normalize(reply.message))
                    || java.util.stream.Stream.concat(reply.cards.stream(), reply.cart.stream()).anyMatch(i -> !Boolean.TRUE.equals(i.allergensDeclared())))) {
                String warning = en
                        ? " Please confirm ingredients and allergy risks directly with staff before ordering."
                        : " Hãy xác nhận trực tiếp thành phần và nguy cơ dị ứng với nhân viên trước khi gọi món.";
                reply.message = reply.message.substring(0, Math.min(reply.message.length(), 900 - warning.length())) + warning;
            }
            return reply.build();
        });
    }

    private ChatTools.Turn generate(ChatMessageRequest input, ChatTools.Turn turn, boolean en) {
        try {
            return llmClient.generateReply(turn.prompt(input.message()), List.of(), en ? "en" : "vi", turn)
                    .filter(turn::finish).isPresent() ? turn : null;
        } catch (RuntimeException providerFailure) {
            return null;
        }
    }

    private void applyTools(ChatTools.Turn turn, Reply r, Long customerId, boolean cleared, String text) {
        if (turn.lookup) lookup(r, customerId);
        if (turn.handoff) {
            if (turn.invalidBooking || ChatMessageParser.foodRisk(text)) {
                replace(r, customerId, new Cart(r.session.cart.areaId(), null, r.session.cart.items(), null), null);
            }
            handoff(r, text);
            return;
        }
        if (!turn.lookup) r.message = turn.answer;
        r.availability = turn.search;
        if (turn.menuRead) {
            r.cards = menu.verified(r.session.context, turn.selected);
            if (turn.combo != null && !turn.lookup) {
                describeCombo(turn, r);
            } else if (r.cards.isEmpty() && turn.shouldSuggestFallbackCards(text)) {
                r.cards = menu.recommend(r.session.context, turn.salesRequested ? menu.sales() : java.util.Map.of())
                        .stream().filter(card -> turn.wasOffered(card.menuItemId())).toList();
            }
        }
        if (turn.unmatched || !turn.selected.isEmpty() && r.cards.isEmpty()) {
            r.say("Mình chưa xác minh được món phù hợp. Bạn kiểm tra lại thực đơn nhé.",
                    "I couldn't verify a suitable dish. Please check the menu.");
        }
        if (turn.combo == null && turn.salesRequested && !turn.hasSales) noSales(r);
        if (turn.search != null && turn.draft == null && !turn.invalidBooking) {
            String reminder = r.en ? " No table is held. Review your draft and tap Confirm to book."
                    : " Bàn chưa được giữ. Bạn kiểm tra nháp rồi bấm Xác nhận đặt bàn để tạo đơn nhé.";
            String base = r.message == null ? "" : r.message;
            r.message = base.substring(0, Math.min(720, base.length())) + reminder;
        }
        if (turn.invalidBooking || cleared && turn.draft != null) {
            r.say("Bạn kiểm tra lại ngày giờ, bàn và món đã chọn nhé.", "Please review the date, time, table and dishes.");
            replace(r, customerId, new Cart(r.session.cart.areaId(), null, r.session.cart.items(), null), null);
        } else if (turn.draft != null) {
            var previous = r.draft;
            booking(r, turn.draft, "", customerId);
            if (previous != null && previous.equals(r.draft)) {
                replace(r, customerId, new Cart(r.session.cart.areaId(), null, r.session.cart.items(), null), null);
            }
            if (customerId == null && !r.actions.contains(LOGIN_REQUIRED)) r.actions.add(LOGIN_REQUIRED);
        }
        if (!r.cards.isEmpty() && r.draft == null && r.handoff == null && turn.draft == null
                && !turn.lookup && !turn.invalidBooking && turn.search == null) {
            int people = r.form.partySize() == null ? 4 : r.form.partySize();
            r.chips = r.en ? List.of("Not spicy", "Combo for " + people, "Find a table", "Vegetarian")
                    : List.of("Món không cay", "Gợi ý combo " + people + " người", "Tìm bàn tối nay", "Món chay");
        }
    }

    private void describeCombo(ChatTools.Turn turn, Reply r) {
        if (!turn.combo.matches(r.cards)) {
            r.cards = List.of();
        } else if ("ASK_PARTY_SIZE".equals(turn.combo.reason())) {
            r.say("Mình chuẩn bị combo cho bao nhiêu khách ạ?", "How many guests should I plan for?");
        } else if (r.cards.isEmpty()) {
            r.say("Mộc chưa tìm được combo phù hợp. Bạn muốn điều chỉnh ngân sách hoặc tiêu chí món ăn không?",
                    "I couldn't find a suitable combo. Would you like to adjust the budget or preferences?");
        } else if (turn.search == null && turn.draft == null) {
            Integer people = r.session.context.partySize();
            if (people == null) {
                r.say("Mình chuẩn bị combo cho bao nhiêu khách ạ?", "How many guests should I plan for?");
                return;
            }
            String total = formatVnd(turn.combo.totalExact(), r.en);
            r.say("Mộc gợi ý thực đơn cho " + people + " khách với tổng dự kiến " + total + " VND.",
                    "Here's a menu for " + people + " with an estimated total of " + total + " VND.");
        }
    }

    private static String formatVnd(java.math.BigDecimal amount, boolean en) {
        var symbols = new java.text.DecimalFormatSymbols(en ? java.util.Locale.US : java.util.Locale.forLanguageTag("vi-VN"));
        symbols.setGroupingSeparator(en ? ',' : '.');
        symbols.setDecimalSeparator(en ? '.' : ',');
        var format = new java.text.DecimalFormat("#,##0.####", symbols);
        format.setGroupingUsed(true);
        return format.format(amount.stripTrailingZeros());
    }

    private void noSales(Reply r) {
        r.say("Mộc chưa có đủ số liệu đặt trước để xếp hạng món bán chạy.",
                "Mộc doesn't have enough pre-order data to rank best sellers yet.");
        if (!r.cards.isEmpty()) r.message += r.en ? " Here are available options." : " Bạn tham khảo các món đang phục vụ nhé.";
    }

    private void greet(Reply r, String text) {
        if (text.contains("cam on") || text.contains("thank")) {
            r.say("Rất vui được giúp bạn! Bạn còn cần mình xem gì cho bữa ăn ở Mộc không?",
                    "You're welcome! Is there anything else I can check for your visit?");
        } else {
            r.say("Chào bạn, mình là lễ tân trực tuyến của Mộc. Mình có thể tư vấn món, tìm bàn, tra đơn hoặc giải đáp về nhà hàng. Bạn cần gì hôm nay?",
                    "Welcome to Mộc! I can suggest dishes, find a table, check your bookings or answer questions about the restaurant. How can I help?");
        }
    }

    private void faq(Reply r, String text) {
        var topics = Topic.detect(text);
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

    private void recommend(Reply r, String text, ChatContext previous) {
        var context = r.session.context;
        boolean popular = ChatMessageParser.bestSeller(text);
        var sales = popular ? menu.sales() : java.util.Map.<Long,Long>of();
        r.cards = menu.recommend(context, sales);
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
        if (popular) {
            if (r.cards.stream().noneMatch(i -> sales.containsKey(i.menuItemId()))) noSales(r);
            else {
                r.cards = r.cards.stream().filter(i -> sales.containsKey(i.menuItemId())).toList();
                r.say("Các món được đặt trước nhiều nhất theo số lượng:", "Most pre-ordered dishes by quantity:");
            }
        }
        if (ChatMessageParser.resetsAllFilters(text)) {
            boolean clearedAllergy = !previous.excluded().isEmpty() || previous.unknownExclusion();
            r.message += clearedAllergy
                    ? (r.en
                            ? " Menu filters have been reset (including allergy/dietary exclusions). Please tell us again or confirm with staff if you have allergies."
                            : " Đã đặt lại bộ lọc món (bao gồm cả bộ lọc dị ứng/kiêng khem). Nếu bạn có dị ứng, vui lòng báo lại hoặc xác nhận với nhân viên.")
                    : (r.en ? " Menu filters have been reset." : " Đã đặt lại bộ lọc món.");
        } else if (ChatMessageParser.isFilterReset(text)) {
            r.message += r.en ? " Updated your menu filters." : " Đã cập nhật lại bộ lọc món.";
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
            r.cart = menu.selected(selected, s.context, input.items() == null || text.isEmpty());
        } catch (ValidationException invalid) {
            if (input.items() != null && !text.isEmpty()) throw invalid;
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
        if (requested == null && input.areaId() == null && java.util.Objects.equals(area, s.cart.areaId())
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
            replace(r, customerId, new Cart(area, null, selected, null), null);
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
        r.say("Mình đã cập nhật nháp. Bàn chưa được giữ. Bạn kiểm tra rồi bấm Xác nhận đặt bàn nhé.",
                "Your draft is ready. No table is held yet. Please check the details and tap Confirm.");
    }

    private void replace(Reply r, Long customerId, Cart cart, Draft draft) {
        if (r.draft != null && customerId != null) drafts.supersede(customerId, r.draft.draftId());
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
            if (draft != null && handoff == null) actions.add(CONFIRM_DRAFT);
            if (fallback || unavailable || intent == BOOKING) actions.add(OPEN_BOOKING_FORM);
            return new ChatMessageResponse(session.id, en ? "en" : "vi", message, unavailable, cards,
                    form, availability, draft, orders, intent, chips, handoff != null, handoff, actions, cart, guides, unavailable);
        }
    }
}
