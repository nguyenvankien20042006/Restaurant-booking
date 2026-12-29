package com.example.backend.chat.service;

import com.example.backend.booking.service.BookingTimePolicy;
import com.example.backend.chat.dto.ChatMessageResponse.HandoffInfo;
import com.example.backend.common.config.RestaurantProperties;
import com.example.backend.common.config.RestaurantProperties.BookingProperties;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.util.EnumMap;
import java.util.List;
import java.util.regex.Pattern;

@Service
@Profile("!health")
public class RestaurantKnowledge {
    enum Topic {
        HOURS("mo cua|dong cua|gio hoat dong|mo luc|mo den|hoat dong den|lam viec den|may gio nghi|nghi luc|phuc vu den|gio phuc vu|may gio mo|may gio dong|gio mo|gio dong|nha hang mo|quan mo|open|opens|opening|hours of operation|business hours|close|closing"),
        LAST("gio cuoi|nhan ban cuoi|gio chot|muon nhat|last (booking|seating|reservation)|latest"),
        DURATION("bao lau duoc ngoi|ngoi.*bao lau|moi luot|thoi luong|dung ban|su dung ban|an trong bao lau|duoc an bao lau|how long.*(stay|dine|sit|seating|reservation lasts?)|duration"),
        LEAD("dat truoc (bao|toi|it|som|may|duoc|trong)|dat ban toi thieu|dat ban toi da|dat ban truoc|truoc bao lau de dat|som nhat|advance|lead time|how early|minimum notice|how far ahead"),
        LATE("giu (cho|ban)|den tre|den muon|di tre|late|grace|hold my table"),
        LIMIT("toi da.*(don|ban)|bao nhieu don|gioi han don|how many (active )?(reservations|bookings)|booking limit|so don toi da|gioi han.*dat ban"),
        CHANGE("huy|sua mon|doi mon|chinh sua|cancel|cancellation|edit|change.*(dish|order|food)"),
        APPROVAL("duyet|xac nhan don|quy trinh|ai xac nhan|approve|approved|approval|pending|confirmation process"),
        ADDRESS("dia chi|o dau|duong di|address|location|directions|where.*(located|restaurant|you)"),
        HOTLINE("so dien thoai|sdt|hotline|lien he|contact|phone|call"),
        EMAIL("email|e-mail"),
        PARKING("do xe|gui xe|dau xe|bai xe|parking|park my"),
        VIP("vip|phong rieng|private room|private dining"),
        HIGH_CHAIR("ghe.*(tre|be|em)|high ?chairs?|baby chair"),
        BIRTHDAY("sinh nhat|birthdays?"),
        PETS("thu cung|cho meo|thu nuoi|mang cho|mang meo|pets?|dogs?|cats?"),
        PAYMENT("thanh toan|quet the|chuyen khoan|payment|pay|cash|cards?"),
        VAT("vat|thue"),
        INVOICE("hoa don|red invoice|invoices?|receipt"),
        DEPOSIT("coc|deposits?");

        final Pattern keywords;
        // terms always contains runtime '|' alternations, so the non-capturing group is required.
        @SuppressWarnings("RegExpUnnecessaryNonCapturingGroup")
        Topic(String terms) {
            keywords = Pattern.compile("\\b(?:" + terms + ")\\b");
        }

        static List<Topic> detect(String text) {
            return java.util.Arrays.stream(values()).filter(t -> t.keywords.matcher(text).find()).toList();
        }
    }

    private final BookingProperties rules;
    private final EnumMap<Topic, Translation> entries = new EnumMap<>(Topic.class);
    private record Translation(String vi, String en) {}

    @Autowired
    public RestaurantKnowledge(RestaurantProperties properties, ObjectMapper json,
            @Value("${app.chat.allow-sample-knowledge:false}") boolean samples)
            throws IOException {
        this(properties, json, new ClassPathResource("restaurant-knowledge.json"), samples);
    }

    RestaurantKnowledge(RestaurantProperties properties, ObjectMapper json, Resource resource) throws IOException {
        this(properties, json, resource, false);
    }

    private RestaurantKnowledge(RestaurantProperties properties, ObjectMapper json, Resource resource, boolean samples)
            throws IOException {
        rules = properties.booking();
        var root = json.readTree(resource.getContentAsByteArray());
        if (!root.isObject()) throw new IllegalStateException("Invalid restaurant knowledge");
        boolean sample = root.has("_sample");
        if (sample && !root.get("_sample").isBoolean()) throw new IllegalStateException("Invalid sample marker");
        for (String key : root.propertyNames()) {
            if ("_sample".equals(key)) continue;
            var topic = Topic.valueOf(key);
            var entry = root.get(key);
            if (policy(topic, false) != null || !entry.isObject() || entry.size() != 2) {
                throw new IllegalStateException("Invalid knowledge topic: " + key);
            }
            if (!entry.path("vi").isString() || !entry.path("en").isString()) {
                throw new IllegalStateException("Expected vi and en text for " + key);
            }
            entries.put(topic, new Translation(validate(entry.path("vi").stringValue(), topic),
                    validate(entry.path("en").stringValue(), topic)));
        }
        if (sample && root.get("_sample").booleanValue() && !samples) entries.clear();
    }

    private static String validate(String value, Topic topic) {
        if (value == null || value.length() > 300 || value.matches("(?s).*[<>\\p{Cntrl}].*")) {
            throw new IllegalArgumentException("Invalid knowledge value: " + topic);
        }
        value = value.strip();
        if (value.isBlank()) return null;
        if (topic == Topic.HOTLINE && !value.matches("\\+?[0-9 ()-]{6,24}")
                || topic == Topic.EMAIL && !value.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) {
            throw new IllegalArgumentException("Invalid staff contact: " + topic);
        }
        return value;
    }

    Object info(boolean en) {
        var topics = new EnumMap<Topic,String>(Topic.class);
        for (var topic : Topic.values()) topics.put(topic, answer(topic, en));
        return java.util.Map.of("booking", rules, "customerChangeMinutes", BookingTimePolicy.CUSTOMER_CHANGE_MINUTES,
                "knowledge", topics);
    }

    HandoffInfo contact(String reason, boolean en) {
        return new HandoffInfo(reason, answer(Topic.HOTLINE, en), answer(Topic.EMAIL, en));
    }

    String answer(Topic topic, boolean en) {
        var entry = entries.get(topic);
        if (entry == null) return policy(topic, en);
        var value = en ? entry.en : entry.vi;
        if (value == null && (topic == Topic.HOTLINE || topic == Topic.EMAIL)) return en ? entry.vi : entry.en;
        return value;
    }

    private String policy(Topic topic, boolean en) {
        return switch (topic) {
            case HOURS -> (en ? "Mộc is open from %s to %s." : "Mộc mở cửa từ %s đến %s.")
                    .formatted(rules.openingTime(), rules.closingTime());
            case LAST -> (en ? "The last seating is at %s." : "Mộc nhận bàn cuối lúc %s.").formatted(rules.lastBookingTime());
            case DURATION -> (en ? "Each seating lasts %d minutes." : "Mỗi lượt dùng bàn kéo dài %d phút.")
                    .formatted(rules.turnDurationMinutes());
            case LEAD -> (en ? "Please book at least %d minutes and up to %d days ahead."
                    : "Bạn đặt trước ít nhất %d phút và tối đa %d ngày nhé.")
                    .formatted(rules.minLeadTimeMinutes(), rules.maxAdvanceDays());
            case LATE -> (en ? "We hold confirmed tables for %d minutes after the booking time."
                    : "Mộc giữ bàn đã duyệt trong %d phút kể từ giờ hẹn.").formatted(rules.holdGraceMinutes());
            case LIMIT -> (en ? "You can have up to %d upcoming bookings." : "Bạn có thể có tối đa %d đơn sắp tới.")
                    .formatted(rules.maxActiveBookingsPerCustomer());
            case CHANGE -> (en ? "For pending or confirmed reservations, edit dishes or cancel at least %d minutes before arrival."
                    : "Bạn có thể sửa món hoặc tự hủy đơn chờ duyệt hay đã duyệt trước giờ hẹn ít nhất %d phút.")
                    .formatted(BookingTimePolicy.CUSTOMER_CHANGE_MINUTES);
            case APPROVAL -> en ? "After you submit, reception reviews your request. Check My reservations for the decision."
                    : "Sau khi bạn gửi đơn, lễ tân sẽ xem xét và duyệt hoặc từ chối. Bạn theo dõi tại mục Đơn của tôi nhé.";
            default -> null;
        };
    }
}
