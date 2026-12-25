package com.example.backend.chat.service;

import com.example.backend.menu.entity.MenuAllergen;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import static com.example.backend.chat.service.ChatContext.Intent.*;
import static com.example.backend.chat.service.ChatContext.Spice.*;

final class ChatMessageParser {

    private static final Pattern VIETNAMESE = Pattern.compile(
            "\\b(toi|minh|cho|mon|chay|duoi|muon|dat ban|ban trong|nguoi|khach|hom nay|ngay mai|xin chao|di ung|khong|thuc don|tra cuu|don sap toi)\\b");
    private static final Pattern ENGLISH = Pattern.compile(
            "\\b(i|hi|hello|please|show|recommend|under|tables?|book|bookings?|reserve|reservations?|people|guests?|vegetarian|vegan|spicy|allergic|without|tomorrow|today|dishes|food|available)\\b");
    private static final Pattern BUDGET = Pattern.compile(
            "\\b(?:duoi|toi da|ngan sach|under|max|budget|up to)\\s+(\\d{1,12}(?:[.,]\\d{3})*)(?:\\s*(k)\\b)?");
    private static final Pattern PARTY = Pattern.compile("\\b(\\d{1,3})\\s*(?:nguoi|khach|people|guests?)\\b");
    private static final Pattern TABLE_FOR = Pattern.compile("\\b(?:table for|party of) (\\d{1,3})\\b");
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

    private ChatMessageParser() {}

    static ChatContext parse(String message, ChatContext previous, LocalDate today) {
        String text = Normalizer.normalize(message.toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "").replaceAll("\\s+", " ").replace('đ', 'd');
        boolean vietnamese = VIETNAMESE.matcher(text).find();
        boolean english = !vietnamese && (ENGLISH.matcher(text).find() || previous.english());
        var budget = BUDGET.matcher(text);
        BigDecimal amount = previous.budget();
        boolean hasBudget = budget.find();
        if (hasBudget) {
            amount = new BigDecimal(budget.group(1).replaceAll("[.,]", ""));
            if (budget.group(2) != null) amount = amount.movePointRight(3);
        }

        var spice = previous.spice();
        if (text.contains("khong cay") || text.contains("not spicy") || text.contains("no spice")) spice = NONE;
        else if (text.contains("it cay") || text.contains("mild")) spice = MILD;
        else if (text.matches(".*\\b(cay|spicy)\\b.*")) spice = SPICY;

        boolean vegetarianRequest = text.matches(".*\\b(chay|vegetarian)\\b.*");
        var exclusions = new HashSet<>(previous.excluded());
        boolean unknown = previous.unknownExclusion() || text.matches(".*\\b(vegan|thuan chay)\\b.*");
        var exclusion = EXCLUSION.matcher(text.replace("khong cay", "").replace("no spice", ""));
        boolean hasExclusion = false;
        while (exclusion.find()) {
            hasExclusion = true;
            for (String term : exclusion.group(1).split("\\s*(?:,|\\band\\b|\\bva\\b|\\bor\\b|\\bhoac\\b)\\s*")) {
                var allergen = ALLERGENS.get(term.strip());
                if (allergen == null) unknown = true;
                else exclusions.add(allergen);
            }
        }
        unknown |= ALLERGY.matcher(ALLERGY_PREFIX.matcher(text).replaceAll("")).find();

        var intent = previous.intent();
        if (text.matches(".*\\b(don cua toi|don sap toi|tra cuu don|my (upcoming )?(reservations?|bookings?))\\b.*")) intent = LOOKUP;
        else if (text.matches(".*\\b(dat ban|ban trong|tables?|book|booking|reserve|reservation)\\b.*")) intent = BOOKING;
        else if (hasBudget || vegetarianRequest || spice != previous.spice() || hasExclusion
                || text.matches(".*\\b(menu|thuc don|mon|goi y|recommend|dishes|dish|food|vegan|allergy)\\b.*")) intent = MENU;

        var party = PARTY.matcher(text);
        var tableFor = TABLE_FOR.matcher(text);
        Integer people = previous.partySize();
        String size = party.find() ? party.group(1) : tableFor.find() ? tableFor.group(1) : null;
        if (size != null) {
            int number = Integer.parseInt(size);
            people = number >= 1 && number <= 20 ? number : null;
        }
        return new ChatContext(english, intent, amount, vegetarianRequest ? Boolean.TRUE : previous.vegetarian(),
                spice, Set.copyOf(exclusions), unknown, people, parseDate(text, today, previous.date()),
                parseTime(text, previous.time()));
    }

    private static LocalDate parseDate(String text, LocalDate today, LocalDate previous) {
        if (text.contains("ngay mai") || text.contains("tomorrow")) return today.plusDays(1);
        if (text.contains("hom nay") || text.contains("today")) return today;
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
