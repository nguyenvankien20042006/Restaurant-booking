package com.example.backend.booking.service;

import com.example.backend.booking.dto.ReservationCreateRequest.Item;
import com.example.backend.booking.entity.ReservationItem;
import com.example.backend.common.exception.BusinessRuleException;
import com.example.backend.common.exception.ConflictException;
import com.example.backend.common.exception.ValidationException;
import com.example.backend.menu.entity.MenuAvailability;
import com.example.backend.menu.service.MenuItemService;
import com.example.backend.menu.service.MenuItemService.BookingItem;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Profile("!health")
public class ReservationPricingService {

    private final MenuItemService menu;

    public ReservationPricingService(MenuItemService menu) {
        this.menu = menu;
    }

    public Quote quote(List<Item> requests, BigDecimal expectedTotal) {
        return quote(requests, expectedTotal, Map.of());
    }

    public Quote quote(List<Item> requests, BigDecimal expectedTotal, Map<Long, ReservationItem> existingItems) {
        if (!requests.isEmpty() && expectedTotal == null) {
            throw invalid("expectedTotal", "Required when ordering items");
        }

        var grouped = requests.stream().collect(Collectors.groupingBy(
                item -> item.menuItemId().longValueExact(), LinkedHashMap::new, Collectors.toList()));
        if (grouped.size() > 30) {
            throw invalid("items", "At most 30 different items can be ordered");
        }

        Map<Long, BookingItem> catalog = menu.lockBookingItems(grouped.keySet()).stream()
                .collect(Collectors.toMap(BookingItem::id, Function.identity()));
        List<QuotedItem> items = new ArrayList<>(grouped.size());
        List<PriceChange> changes = new ArrayList<>();
        for (var group : grouped.entrySet()) {
            long id = group.getKey();
            List<Item> lines = group.getValue();
            int quantity = lines.stream().mapToInt(line -> line.quantity().intValueExact()).sum();
            if (quantity > 50) {
                throw invalid("items", "Combined quantity must be between 1 and 50 for each item");
            }
            String note = lines.stream().map(Item::note).filter(Objects::nonNull)
                    .map(String::strip).filter(value -> !value.isEmpty()).distinct().collect(Collectors.joining("\n"));
            if (note.length() > 255) {
                throw invalid("items", "Combined note must be at most 255 characters for each item");
            }

            BookingItem item = catalog.get(id);
            ReservationItem existing = existingItems.get(id);
            if (existing == null || quantity > existing.getQuantity()) {
                requireOrderable(id, item);
            }

            String name = existing == null ? item.name() : existing.getItemName();
            BigDecimal unitPrice = existing == null ? item.price() : existing.getUnitPrice();
            lines.stream().map(Item::expectedUnitPrice)
                    .filter(price -> price.compareTo(unitPrice) != 0).distinct()
                    .forEach(price -> changes.add(new PriceChange(id, price, unitPrice)));
            items.add(new QuotedItem(id, name, unitPrice, quantity, note.isEmpty() ? null : note));
        }

        BigDecimal total = items.stream().map(QuotedItem::lineTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal expected = expectedTotal == null ? BigDecimal.ZERO : expectedTotal;
        if (!changes.isEmpty() || expected.compareTo(total) != 0) {
            throw new ConflictException("PRICE_CHANGED", "Review the current item prices and total",
                    Map.of("items", changes, "expectedTotal", expected, "currentTotal", total,
                            "expectedTotalExact", expected.toPlainString(), "currentTotalExact", total.toPlainString()));
        }
        return new Quote(items, total);
    }

    private static void requireOrderable(long id, BookingItem item) {
        if (item == null || !item.published()) {
            throw new BusinessRuleException("MENU_ITEM_UNAVAILABLE", "The menu item cannot be ordered",
                    Map.of("menuItemId", id));
        }
        if (item.availability() != MenuAvailability.AVAILABLE) {
            throw new BusinessRuleException("MENU_ITEM_SOLD_OUT", "The menu item is sold out",
                    Map.of("menuItemId", id));
        }
    }

    private static ValidationException invalid(String field, String message) {
        return new ValidationException("Validation failed", Map.of(field, message));
    }

    public record Quote(List<QuotedItem> items, BigDecimal total) {}

    public record QuotedItem(long id, String name, BigDecimal unitPrice, int quantity, String note) {
        BigDecimal lineTotal() {
            return unitPrice.multiply(BigDecimal.valueOf(quantity));
        }
    }

    public record PriceChange(long menuItemId, BigDecimal expectedUnitPrice, BigDecimal currentUnitPrice) {
        @JsonProperty("expectedUnitPriceExact")
        public String expectedUnitPriceExact() {
            return expectedUnitPrice.toPlainString();
        }

        @JsonProperty("currentUnitPriceExact")
        public String currentUnitPriceExact() {
            return currentUnitPrice.toPlainString();
        }
    }
}
