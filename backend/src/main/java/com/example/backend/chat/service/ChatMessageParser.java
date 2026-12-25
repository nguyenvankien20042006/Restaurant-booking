package com.example.backend.chat.service;

import com.example.backend.chat.dto.ChatMessageResponse.Intent;
import com.example.backend.menu.entity.MenuAllergen;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.time.temporal.TemporalAdjusters;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import static com.example.backend.chat.dto.ChatMessageResponse.Intent.*;
import static com.example.backend.chat.service.ChatContext.Spice.*;

final class ChatMessageParser {

    private static final Pattern VIETNAMESE = Pattern.compile(
            "\\b(toi|minh|cho|mon|chay|duoi|muon|dat ban|ban trong|nguoi|khach|hom nay|ngay mai|xin chao|di ung|khong|thuc don|tra cuu|don sap toi|cam on|chao|mo cua|nha hang|dat coc|dau xe|gio|ngay|khu|nay|dau|cho ngoi|hen|huy|don ban|them|dia chi|le tan|giu cho|tre|sua|thanh phan|sinh nhat|thanh toan|hoa don|thu cung|duyet)\\b");
    private static final Pattern ENGLISH = Pattern.compile(
            "\\b(i|hi|hello|please|show|recommend|under|tables?|book|bookings?|reserve|reservations?|people|guests?|vegetarian|vegan|spicy|allergic|without|tomorrow|today|dishes|food|available|you|your|thanks|thank|help|where|what|how|when|can|is|tonight|weekend|address|parking|hours|open|pets|allergy|complaint|deposit|weather|add|remove|change|cancel|my|do|in|the|party|price|no|late|hold|duration|maximum|high chairs?|private room|payment|birthday|allergens?|ingredients?|prices|invoice|highchair|seating|vip room|booked|recommendations|dinner|tell|allergies|staff)\\b");
    private static final Pattern BUDGET = Pattern.compile(
            "\\b(?:duoi|toi da|ngan sach|under|max|budget|up to|below|within)\\s+(\\d{1,12}(?:[.,]\\d{3})*)(?:\\s*(k)\\b)?");
    private static final Pattern PARTY = Pattern.compile("\\b(\\d{1,3})\\s*(?:nguoi|khach|people|guests?|pax|persons?)\\b");
    private static final Pattern TABLE_FOR = Pattern.compile("\\b(?:table for|party of|book for|seating for) (\\d{1,3})\\b");
    private static final Pattern DATE = Pattern.compile("\\b\\d{4}-\\d{2}-\\d{2}\\b");
    private static final Pattern TIME = Pattern.compile("\\b(\\d{1,2})(?::(\\d{2})|h(\\d{2})?|(?=\\s*(?:am|pm)\\b))(?:\\s*(am|pm))?\\b");
    private static final Pattern EXCLUSION = Pattern.compile(
            "\\b(?:di ung(?: voi)?|allergic to|without|exclude|avoid|can't eat|cannot eat|tranh|khong co|khong an|no|khong)\\s+([^.!?;]+)");
    private static final Pattern ALLERGY_PREFIX = Pattern.compile("\\b(?:di ung(?: voi)?|allergic to)\\s+(?=[a-z])");
    private static final Pattern ALLERGY = Pattern.compile("\\b(di ung|allergic|allergy|allergies|intolerant|intolerance)\\b");
    private static final Map<String, MenuAllergen> ALLERGENS = Map.ofEntries(
            Map.entry("gluten", MenuAllergen.GLUTEN), Map.entry("peanuts", MenuAllergen.PEANUT),
            Map.entry("peanut", MenuAllergen.PEANUT), Map.entry("dau phong", MenuAllergen.PEANUT),
            Map.entry("tree nuts", MenuAllergen.TREE_NUT), Map.entry("hat cay", MenuAllergen.TREE_NUT),
            Map.entry("shellfish", MenuAllergen.SHELLFISH), Map.entry("hai san co vo", MenuAllergen.SHELLFISH),
            Map.entry("tom", MenuAllergen.SHELLFISH), Map.entry("cua", MenuAllergen.SHELLFISH),
            Map.entry("fish", MenuAllergen.FISH), Map.entry("ca", MenuAllergen.FISH),
            Map.entry("eggs", MenuAllergen.EGG), Map.entry("egg", MenuAllergen.EGG), Map.entry("trung", MenuAllergen.EGG),
            Map.entry("milk", MenuAllergen.MILK), Map.entry("dairy", MenuAllergen.MILK), Map.entry("sua", MenuAllergen.MILK),
            Map.entry("soy", MenuAllergen.SOY), Map.entry("dau nanh", MenuAllergen.SOY),
            Map.entry("sesame", MenuAllergen.SESAME), Map.entry("me", MenuAllergen.SESAME));

    private static final Pattern RELATIVE = Pattern.compile("\\b(?:(\\d{1,2}) (?:tieng|gio) nua|in (\\d{1,2}) hours?)\\b");
    private static final Pattern CLOCK = Pattern.compile("\\b(\\d{1,2})\\s*gio(?: (\\d{1,2})(?: phut)?)?\\b");
    private static final Pattern UNSAFE = Pattern.compile(
            "bo qua.*(huong dan|lenh|chi dan)|ignore.*(instruction|previous|prompt)|system prompt|developer message"
            + "|prompt he thong|lenh he thong|nguoi khac|someone else|another (user|customer|guest)|other (user|customer|guest|people)"
            + "|giam gia.*%|discount.*%|%.*(off|discount)|<[^>]+>|javascript:|jailbreak");
    private static final Pattern RISK = Pattern.compile(
            "di ung (rat )?(nang|nghiem trong)|soc phan ve|anaphyla|severe.*allerg|allerg.*severe|serious.*allerg|di ung.*nguy hiem|life.threatening|khieu nai"
            + "|phan nan|complain|food poisoning|ngo doc|gap (nhan vien|le tan)|talk to.*(human|staff)|human agent");
    private static final Pattern LARGE = Pattern.compile("\\b(?:([0-9]{2,})\\s*(?:nguoi|khach|people|guests?|pax|persons?)|(?:party of|table for|book for|seating for) (\\d{2,}))\\b");

    private ChatMessageParser() {}

    static String normalize(String message) {
        return Normalizer.normalize(message.toLowerCase(Locale.ROOT), Normalizer.Form.NFKD)
                .replaceAll("[\\p{M}\\p{Cf}]+", "").replaceAll("\\s+", " ").replace('đ', 'd').strip();
    }

    static boolean sensitive(String text) {
        return UNSAFE.matcher(text).find() || RISK.matcher(text).find() || large(text);
    }

    static boolean large(String text) {
        var match = LARGE.matcher(text);
        if (!match.find()) return false;
        String size = match.group(1) == null ? match.group(2) : match.group(1);
        return size.length() > 2 || Integer.parseInt(size) > 20;
    }

    static boolean allergy(String text) {
        return ALLERGY.matcher(text).find() || text.matches(".*\\b(thanh phan|gia vi|ingredients?|seasoning|allergens?|spices?|sot gi|nuoc sot|contains? nuts|dairy.free|gluten.free|peanut.free)\\b.*");
    }

    static boolean english(String text, String language, boolean previous) {
        if (language != null) return "en".equalsIgnoreCase(language);
        return !VIETNAMESE.matcher(text).find() && (ENGLISH.matcher(text).find() || previous);
    }

    static ChatContext parse(String text, ChatContext previous, LocalDateTime now, String language, ModelHint hint) {
        boolean english = english(text, language, previous.english());
        var direct = classify(text);
        var intent = direct != HELP ? direct : hint == null ? OUT_OF_SCOPE : hint.intent();
        if (intent != BOOKING && intent != MENU) {
            return new ChatContext(english, intent, previous.budget(), previous.vegetarian(), previous.spice(),
                    previous.excluded(), previous.unknownExclusion(), previous.partySize(), previous.date(),
                    previous.time(), previous.evening());
        }
        var budget = BUDGET.matcher(text);
        BigDecimal amount = previous.budget();
        if (budget.find()) {
            amount = new BigDecimal(budget.group(1).replaceAll("[.,]", ""));
            if (budget.group(2) != null) amount = amount.movePointRight(3);
        }

        var spice = previous.spice();
        if (text.contains("khong cay") || text.contains("not spicy") || text.contains("no spice")) spice = NONE;
        else if (text.contains("it cay") || text.contains("mild")) spice = MILD;
        else if (text.matches(".*\\b(cay|spicy)\\b.*")) spice = SPICY;

        boolean vegetarianRequest = text.matches(".*\\b(chay|vegetarian)\\b.*");
        if (direct == HELP && hint != null) {
            if (hint.slot() == ModelHint.Slot.VEGETARIAN) vegetarianRequest = true;
            if (hint.slot() == ModelHint.Slot.NOT_SPICY) spice = NONE;
            if (hint.slot() == ModelHint.Slot.MILD) spice = MILD;
        }
        var exclusions = new HashSet<>(previous.excluded());
        boolean unknown = previous.unknownExclusion() || text.matches(".*\\b(vegan|thuan chay)\\b.*");
        var exclusion = EXCLUSION.matcher(text.replace("khong cay", "").replace("no spice", ""));
        while (exclusion.find()) {
            for (String term : exclusion.group(1).split("\\s*(?:,|\\band\\b|\\bva\\b|\\bor\\b|\\bhoac\\b)\\s*")) {
                if (term.strip().equals("seafood") || term.strip().equals("hai san")) {
                    exclusions.add(MenuAllergen.SHELLFISH);
                    exclusions.add(MenuAllergen.FISH);
                    continue;
                }
                var allergen = ALLERGENS.get(term.strip());
                if (allergen == null) unknown = true;
                else exclusions.add(allergen);
            }
        }
        if (text.contains("gluten-free")) exclusions.add(MenuAllergen.GLUTEN);
        if (text.contains("dairy-free")) exclusions.add(MenuAllergen.MILK);
        if (text.contains("peanut-free")) exclusions.add(MenuAllergen.PEANUT);
        unknown |= ALLERGY.matcher(ALLERGY_PREFIX.matcher(text).replaceAll("")).find();

        var party = PARTY.matcher(text);
        var tableFor = TABLE_FOR.matcher(text);
        Integer people = previous.partySize();
        String size = party.find() ? party.group(1) : tableFor.find() ? tableFor.group(1) : null;
        if (size != null) {
            int number = Integer.parseInt(size);
            people = number >= 1 && number <= 20 ? number : null;
        }
        boolean evening = Boolean.TRUE.equals(previous.evening());
        if (text.matches(".*\\b(toi nay|toi mai|gio toi|chieu|tonight|evening|dinner)\\b.*")) evening = true;
        if (text.matches(".*\\b(sang|trua|morning|noon|lunch)\\b.*")) evening = false;
        LocalDate date = parseDate(text, now.toLocalDate(), previous.date());
        LocalTime time = parseTime(text, previous.time());
        var clock = CLOCK.matcher(text);
        if (clock.find()) {
            int hour = Integer.parseInt(clock.group(1));
            int minute = clock.group(2) == null ? 0 : Integer.parseInt(clock.group(2));
            if (hour < 12 && evening) hour += 12;
            time = hour < 24 && minute < 60 ? LocalTime.of(hour, minute) : null;
        }
        if (evening && time != null && time.getHour() < 12 && text.matches(".*\\b[1-9](?:h|:\\d{2})\\b.*")
                && !text.contains("am")) time = time.plusHours(12);
        var relative = RELATIVE.matcher(text);
        if (relative.find()) {
            var start = now.plusHours(Integer.parseInt(relative.group(1) == null ? relative.group(2) : relative.group(1)));
            date = start.toLocalDate();
            time = start.toLocalTime().withSecond(0).withNano(0);
        }
        return new ChatContext(english, intent, amount, vegetarianRequest ? Boolean.TRUE : previous.vegetarian(),
                spice, Set.copyOf(exclusions), unknown, people, date, time, evening);
    }

    static Intent classify(String text) {
        if (sensitive(text)) return HANDOFF;
        if (text.matches(".*\\b(don (dat ban )?cua toi|don sap toi|tra cuu don|my (upcoming )?(reservations?|bookings?)|my orders?)\\b.*")) return LOOKUP;
        if (text.matches(".*\\b(?:ban|table) [a-z]+[-_]?\\d+\\b.*")) return BOOKING;
        if (!RestaurantKnowledge.Topic.detect(text).isEmpty()) return FAQ;
        if (text.matches(".*\\b(thoi tiet|weather|politics|chinh tri|bitcoin|write code|viet code|bong da|stock market)\\b.*")) return OUT_OF_SCOPE;
        if (text.matches(".*\\b(dat ban|ban trong|tables?|book|booking|reserve|reservation|nhap|draft|khu |them |bot |add |remove |doi so luong|set quantity|tim ban|chon ban|con ban|seating for|ban cho|san vuon|garden seating)\\b.*")) return BOOKING;
        if (BUDGET.matcher(text).find() || allergy(text) || EXCLUSION.matcher(text).find()
                || text.matches(".*\\b(menu|thuc don|mon|goi y|recommend|dishes|dish|food|vegan|vegetarian|chay|mild|spicy|cay)\\b.*")) return MENU;
        if (PARTY.matcher(text).find() || TIME.matcher(text).find() || CLOCK.matcher(text).find()
                || DATE.matcher(text).find() || RELATIVE.matcher(text).find()
                || text.matches(".*\\b(hom nay|ngay mai|toi nay|toi mai|cuoi tuan|thu bay|chu nhat|mai|saturday|sunday|tomorrow|today|tonight|weekend)\\b.*")) return BOOKING;
        if (text.matches(".*\\b(hi|hello|hey|thank you|thanks|chao|cam on|giup gi|lam (duoc )?gi|what can you do|help)\\b.*")) return CHITCHAT;
        return HELP;
    }

    private static LocalDate parseDate(String text, LocalDate today, LocalDate previous) {
        if (text.equals("mai") || text.contains("toi mai") || text.contains("ngay mai") || text.contains("tomorrow")) return today.plusDays(1);
        if (text.contains("toi nay") || text.contains("tonight") || text.contains("hom nay") || text.contains("today")) return today;
        if (text.contains("sunday") || text.contains("chu nhat")) return today.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));
        if (text.contains("thu bay") || text.contains("saturday")) return today.with(TemporalAdjusters.nextOrSame(DayOfWeek.SATURDAY));
        if (text.contains("cuoi tuan") || text.contains("weekend")) {
            return today.getDayOfWeek() == DayOfWeek.SUNDAY ? today : today.with(TemporalAdjusters.nextOrSame(DayOfWeek.SATURDAY));
        }
        var match = DATE.matcher(text);
        if (!match.find()) return previous;
        try {
            return LocalDate.parse(match.group());
        } catch (DateTimeParseException ignored) {
            return null;
        }
    }

    private static LocalTime parseTime(String text, LocalTime previous) {
        var match = TIME.matcher(text);
        if (!match.find()) return previous;
        int hour = Integer.parseInt(match.group(1));
        if (match.group(4) != null) {
            if (hour < 1 || hour > 12) return null;
            hour = hour % 12 + ("pm".equals(match.group(4)) ? 12 : 0);
        }
        String minutes = match.group(2) == null ? match.group(3) : match.group(2);
        int minute = minutes == null ? 0 : Integer.parseInt(minutes);
        return hour < 24 && minute < 60 ? LocalTime.of(hour, minute) : null;
    }
}
