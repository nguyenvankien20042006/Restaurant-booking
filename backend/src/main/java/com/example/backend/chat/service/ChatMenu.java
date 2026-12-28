package com.example.backend.chat.service;

import com.example.backend.chat.dto.ChatMessageRequest;
import com.example.backend.chat.dto.ChatMessageRequest.Selection;
import com.example.backend.chat.dto.ChatMessageResponse.MenuCard;
import com.example.backend.common.exception.ValidationException;
import com.example.backend.menu.dto.MenuItemResponse;
import com.example.backend.menu.entity.MenuAllergen;
import com.example.backend.menu.service.MenuItemService;
import com.example.backend.menu.service.MenuCategoryService;
import com.example.backend.booking.repository.ReservationItemRepository;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

import static com.example.backend.chat.service.ChatMessageParser.normalize;

@Service
@Profile("!health")
@RequiredArgsConstructor
class ChatMenu {
    private static final Pattern EDIT = Pattern.compile(
            "^(?:please |cho (?:toi|minh) )?(them|add|remove|bo|bot|xoa|doi|set|change)\\s+(?:(\\d{1,3})\\s+)?(?:phan |suat |mon |dish )?(.+?)(?: (?:thanh|to) (\\d{1,3})| x\\s*(\\d{1,3}))?[.!?]*$");
    private final MenuItemService menu;

    private final ReservationItemRepository orders;
    private final MenuCategoryService categories;

    Map<Long, Long> sales() {
        return orders.sales().stream().collect(Collectors.toMap(
                ReservationItemRepository.Sales::getDishId, ReservationItemRepository.Sales::getUnits));
    }

    Map<Long,String> categories() {
        return categories.listPublicCategories().stream().collect(Collectors.toMap(i -> i.id(), i -> i.name()));
    }

    List<MenuCard> recommend(ChatContext context, Map<Long,Long> sales) {
        var names = categories();
        var counts = sales.isEmpty() ? sales() : sales;
        var ranked = eligible(context).stream()
                .filter(i -> context.budget() == null || sized(i, context, counts).total().compareTo(context.budget()) <= 0)
                .sorted(Comparator.<MenuItemResponse>comparingLong(i -> sales.getOrDefault(i.id(), 0L)).reversed()
                        .thenComparing(i -> !normalize(names.getOrDefault(i.categoryId(), ""))
                                .matches(".*(mon chinh|main|com|lau|bun|pho).*"))
                        .thenComparingLong(MenuItemResponse::id)).toList();
        var choices = new java.util.LinkedHashSet<MenuItemResponse>();
        if (sales.isEmpty()) {
            var seen = new HashSet<Long>();
            for (var item : ranked) if (seen.add(item.categoryId())) choices.add(item);
        }
        choices.addAll(ranked);
        return choices.stream().limit(3).map(i -> sized(i, context, counts)).toList();
    }

    List<MenuCard> verified(ChatContext context, List<Long> ids) {
        var catalog = eligible(context);
        var counts = sales();
        return ids.stream().distinct().flatMap(id -> catalog.stream().filter(i -> i.id() == id))
                .map(i -> sized(i, context, counts))
                .filter(i -> context.budget() == null || i.total().compareTo(context.budget()) <= 0)
                .limit(12).toList();
    }

    private MenuCard sized(MenuItemResponse item, ChatContext context, Map<Long, Long> counts) {
        return card(item, context.english(), context.partySize() == null ? 1
                : (context.partySize() + item.servingSize() - 1) / item.servingSize(), counts);
    }

    List<MenuItemResponse> eligible(ChatContext context) {
        if (context.unknownExclusion()) return List.of();
        return menu.listPublicItems(null, null, null, context.budget(), context.vegetarian(), context.excluded())
                .stream().filter(MenuItemResponse::visible).filter(MenuItemResponse::orderable)
                .filter(item -> switch (context.spice()) {
                    case NONE -> item.spicyLevel() == 0;
                    case MILD -> item.spicyLevel() <= 1;
                    case SPICY -> item.spicyLevel() >= 2;
                    case ANY -> true;
                }).toList();
    }

    private static MenuCard card(MenuItemResponse item, boolean english, int quantity, Map<Long, Long> counts) {
        String name = english && item.nameEn() != null && !item.nameEn().isBlank() ? item.nameEn() : item.nameVi();
        String description = english && item.descriptionEn() != null && !item.descriptionEn().isBlank()
                ? item.descriptionEn() : item.description();
        return new MenuCard(item.id(), name, item.price(), item.servingSize(), quantity,
                item.price().multiply(BigDecimal.valueOf(quantity)), item.allergens(), item.allergensDeclared(),
                item.nameVi(), item.imageUrl(), description, item.tags(), item.spicyLevel(),
                item.vegetarian(), counts.getOrDefault(item.id(), 0L));
    }

    static boolean sameSelection(List<MenuCard> saved, List<MenuCard> current) {
        if (saved.size() != current.size()) return false;
        for (int i = 0; i < saved.size(); i++) {
            var old = saved.get(i);
            var item = current.get(i);
            if (old.menuItemId() != item.menuItemId() || old.quantity() != item.quantity()
                    || old.unitPrice().compareTo(item.unitPrice()) != 0
                    || !sameAllergens(old, item.allergensDeclared(), item.allergens())) return false;
        }
        return true;
    }

    static boolean sameAllergens(MenuCard saved, boolean declared,
                                 List<MenuAllergen> allergens) {
        if (saved.allergensDeclared() == null || saved.allergensDeclared() != declared) return false;
        if (!declared) return saved.allergens() == null && allergens == null;
        return saved.allergens() != null && allergens != null
                && Set.copyOf(saved.allergens()).equals(Set.copyOf(allergens));
    }

    static boolean isEdit(String message) {
        var text = normalize(message);
        var original = java.text.Normalizer.normalize(message.strip(), java.text.Normalizer.Form.NFC);
        return !original.matches("(?ius)^(?:(?:cho (?:tôi|mình)|please) )?bò\\s+.*") && EDIT.matcher(text).matches()
                && !ChatMessageParser.isFilterReset(text)
                && !text.matches(".*\\b(ban|table|guests?|people|nguoi|khach|gio|ngay|time|date|\\d+h\\d*)\\b.*")
                && !text.contains(":");
    }

    // Null means an ambiguous, unavailable or invalid natural-language selection. Don't mutate the cart.
    List<Selection> edit(ChatMessageRequest input, String text, ChatSessions.Session session) {
        if (input.items() != null) return input.items();
        var edit = EDIT.matcher(text);
        if (!isEdit(input.message()) || !edit.matches()) return session.cart.items();
        String name = edit.group(3).strip().replaceFirst("^(so luong |quantity of )", "");
        var catalog = menu.listPublicItems(null, null, null, null, null, Set.of());
        var matches = catalog.stream().filter(i -> normalize(i.nameVi()).equals(name)
                || i.nameEn() != null && normalize(i.nameEn()).equals(name)).toList();
        if (matches.isEmpty() && name.contains(" ")) {
            // Allow "cơm gà" for "Cơm gà Hội An" only if the whole phrase identifies one menu item.
            String phrase = " " + name + " ";
            matches = catalog.stream().filter(i -> (" " + normalize(i.nameVi()) + " ").contains(phrase)
                    || i.nameEn() != null && (" " + normalize(i.nameEn()) + " ").contains(phrase)).toList();
        }
        if (matches.size() != 1) return null;
        long id = matches.get(0).id();
        var result = new ArrayList<>(session.cart.items());
        int previous = result.stream().filter(item -> item.menuItemId() == id).mapToInt(Selection::quantity).sum();
        String count = edit.group(4) != null ? edit.group(4) : edit.group(5) != null ? edit.group(5) : edit.group(2);
        int quantity = count == null ? 1 : Integer.parseInt(count);
        int next = switch (edit.group(1)) {
            case "add", "them" -> previous + quantity;
            case "remove", "bo", "xoa", "bot" -> previous == 0 ? -1 : count == null ? 0 : previous - quantity;
            default -> count == null ? -1 : quantity;
        };
        if (next < 0 || next > 50) return null;
        result.removeIf(item -> item.menuItemId() == id);
        if (next > 0) result.add(new Selection(id, next));
        return result.size() > 30 ? null : result;
    }

    List<MenuCard> selected(List<Selection> selections, ChatContext context) {
        return selected(selections, context, true);
    }

    List<MenuCard> selected(List<Selection> selections, ChatContext context, boolean enforceBudget) {
        if (selections.isEmpty()) return List.of();
        var catalog = eligible(context);
        var seen = new HashSet<Long>();
        var counts = sales();
        var cards = new ArrayList<MenuCard>();
        BigDecimal total = BigDecimal.ZERO;
        for (var selection : selections) {
            var item = catalog.stream().filter(i -> i.id() == selection.menuItemId()).findFirst()
                    .orElseThrow(() -> new ValidationException("Selected dish unavailable or incompatible"));
            if (!seen.add(item.id())) throw new ValidationException("Duplicate dish");
            var card = card(item, context.english(), selection.quantity(), counts);
            cards.add(card);
            total = total.add(card.total());
        }
        if (enforceBudget && context.budget() != null && total.compareTo(context.budget()) > 0) {
            throw new ValidationException("Selected dishes exceed budget");
        }
        return cards;
    }
}
