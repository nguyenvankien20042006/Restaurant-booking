package com.example.backend.chat.service;

import com.example.backend.chat.dto.ChatMessageResponse.MenuCard;
import com.example.backend.menu.dto.MenuItemResponse;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.EnumMap;

import static com.example.backend.chat.service.ChatMessageParser.normalize;

/** One main and up to three complementary courses, each sized for the whole party. */
record ChatCombo(List<Line> items, BigDecimal totalExact, String reason) {
    record Line(long id, int quantity, BigDecimal unitPrice, BigDecimal lineTotal) {}

    static ChatCombo empty(String reason) {
        return new ChatCombo(List.of(), BigDecimal.ZERO, reason);
    }

    private enum Course { MAIN, STARTER, DRINK, DESSERT, OTHER }

    private static Course course(String category) {
        String name = normalize(category);
        if (name.matches(".*(mon chinh|main|entree|rice|noodles|com|lau|bun|pho).*")) return Course.MAIN;
        if (name.matches(".*(khai vi|starter|appetizer|salad).*")) return Course.STARTER;
        if (name.matches(".*(do uong|drink|beverage).*")) return Course.DRINK;
        if (name.matches(".*(trang mieng|dessert).*")) return Course.DESSERT;
        return Course.OTHER;
    }

    static ChatCombo suggest(List<MenuItemResponse> dishes, Map<Long, String> categories,
                             int people, BigDecimal limit) {
        // Minimise cost per course after rounding portions up, not price per serving.
        var cheapest = new EnumMap<Course, Line>(Course.class);
        var byCost = Comparator.comparing(Line::lineTotal).thenComparingLong(Line::id);
        for (var dish : dishes) {
            int quantity = (people + dish.servingSize() - 1) / dish.servingSize();
            var line = new Line(dish.id(), quantity, dish.price(), dish.price().multiply(BigDecimal.valueOf(quantity)));
            var course = course(categories.getOrDefault(dish.categoryId(), ""));
            cheapest.merge(course, line, (a, b) -> byCost.compare(a, b) <= 0 ? a : b);
        }
        var main = cheapest.remove(Course.MAIN);
        if (main == null) main = cheapest.remove(Course.OTHER);
        if (main == null || cheapest.isEmpty()) return empty("NO_MATCHING_COURSES");
        var lines = new ArrayList<Line>();
        lines.add(main);
        var total = main.lineTotal();
        for (var side : cheapest.values().stream().sorted(byCost).toList()) {
            var next = total.add(side.lineTotal());
            if (lines.size() == 4 || limit != null && next.compareTo(limit) > 0) break;
            lines.add(side);
            total = next;
        }
        return lines.size() < 2 ? empty("INSUFFICIENT_BUDGET") : new ChatCombo(List.copyOf(lines), total, null);
    }

    // A menu edit between the tool call and session update invalidates the entire quote.
    boolean matches(List<MenuCard> cards) {
        if (cards.size() != items.size()) return false;
        for (int i = 0; i < cards.size(); i++) {
            var card = cards.get(i);
            var line = items.get(i);
            if (card.menuItemId() != line.id() || card.quantity() != line.quantity()
                    || card.total().compareTo(line.lineTotal()) != 0) return false;
        }
        return true;
    }
}
