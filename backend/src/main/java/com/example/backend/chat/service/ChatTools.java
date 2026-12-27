package com.example.backend.chat.service;

import com.example.backend.booking.dto.AvailabilityResponse;
import com.example.backend.booking.service.AvailabilityService;
import com.example.backend.booking.service.BookingTimePolicy;
import com.example.backend.booking.service.ReservationReadService;
import com.example.backend.chat.dto.ChatMessageRequest;
import com.example.backend.chat.dto.ChatMessageRequest.Selection;
import com.example.backend.chat.dto.ChatMessageResponse.Intent;
import com.example.backend.common.exception.ApiException;
import com.example.backend.floor.service.FloorService;
import com.example.backend.menu.dto.MenuItemResponse;
import com.example.backend.menu.entity.MenuAllergen;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.DateTimeException;
import java.util.*;
import java.util.regex.Pattern;

import static com.example.backend.chat.service.ChatMessageParser.normalize;

@Service
@Profile("!health")
@RequiredArgsConstructor
class ChatTools {
    private static final Pattern DATE_TOKEN = Pattern.compile("\\b\\d{4}-\\d{2}-\\d{2}\\b");
    private static final Pattern PHONE_TOKEN = Pattern.compile("(?<![\\w+])\\+?\\d(?:[ ()-]*\\d){5,}(?!\\w)");

    private final ChatMenu menu;
    private final RestaurantKnowledge knowledge;
    private final AvailabilityService availability;
    private final FloorService floor;
    private final ReservationReadService reservations;
    private final BookingTimePolicy times;
    private final ObjectMapper json;

    // Mask complete public tokens only in the PII check. Keep the original formatting in the reply.
    private String withoutPublicDetails(String text) {
        String check = DATE_TOKEN.matcher(text).replaceAll(" ");
        var hotlines = new HashSet<String>();
        for (boolean en : new boolean[]{false, true}) {
            var official = knowledge.contact("", en);
            if (official.hotline() != null) hotlines.add(compactPhone(official.hotline()));
            if (official.email() != null) {
                check = check.replaceAll("(?<![\\w.%+@-])" + Pattern.quote(official.email())
                        + "(?![\\w@-]|\\.\\w)", " ");
            }
        }
        return PHONE_TOKEN.matcher(check).replaceAll(match ->
                hotlines.contains(compactPhone(match.group())) ? " " : match.group());
    }

    private static String compactPhone(String value) {
        return value.replaceAll("[ ()-]", "");
    }

    // Request-scoped preview. No database writes until ChatSessions rechecks ownership and locks the row.
    final class Turn implements LlmAssistantClient.Tools {
        private final ChatSessions.State state;
        private final Long customer;
        private final ChatContext context;
        private final Set<Long> offered = new HashSet<>();
        private final Set<MenuAllergen> excluded = new HashSet<>();
        final List<Long> selected = new ArrayList<>();
        boolean unmatched, menuRead, infoRead, lookup, handoff, salesRequested, hasSales, stale, invalidBooking;
        AvailabilityResponse search;
        ChatMessageRequest draft;
        LocalDate date;
        LocalTime time;
        Integer party;
        String answer;

        Turn(ChatSessions.State state, Long customer, ChatMessageRequest input) {
            this.state = state;
            this.customer = customer;
            context = ChatMessageParser.parse(input.message(), state.context(), times.now(), input.language(), null);
            salesRequested = ChatMessageParser.bestSeller(normalize(input.message()));
        }

        String prompt(String message) {
            var cart = state.cart();
            return "Restaurant local time " + times.now().withNano(0) + "\nActive filters/form " + state.context()
                    + "\nPrevious card IDs " + state.shown() + "\nCart "
                    + (cart == null ? "[]" : cart.items() + " area=" + cart.areaId() + " table=" + cart.tableId())
                    + "\nGuest: " + PiiSanitizer.sanitize(message);
        }

        @Override
        public Object call(String name, JsonNode args) {
            if (handoff) return Map.of("handoffToStaff", true);
            try {
                return switch (name) {
                    case "get_menu" -> dishes(args);
                    case "get_restaurant_info" -> {
                        infoRead = true;
                        yield knowledge.info(context.english());
                    }
                    case "get_my_reservations" -> {
                        // No model-supplied identity. Return only a count; order details stay in the UI.
                        if (customer != null && args.size() != 0) yield Map.of("error", "No arguments allowed");
                        lookup = true;
                        yield customer == null ? Map.of("authenticated", false)
                                : Map.of("authenticated", true, "upcomingCount", reservations.upcoming(customer, times.now()).size());
                    }
                    case "search_tables", "set_draft" -> booking(name, args);
                    case "handoff_to_staff" -> refer();
                    default -> Map.of("error", "Unknown function");
                };
            } catch (ApiException | IllegalArgumentException | DateTimeException invalid) {
                return Map.of("error", "Invalid or unavailable selection. Ask the guest to check details.");
            }
        }

        private Object refer() {
            handoff = true;
            return Map.of("handoffToStaff", true);
        }

        private Object dishes(JsonNode args) {
            menuRead = true;
            String query = normalize(args.path("query").asString(""));
            var category = number(args, "categoryId");
            var max = number(args, "maxPrice");
            var spice = number(args, "spiceLevel");
            String sort = args.path("sortBy").asString("");
            salesRequested |= "BEST_SELLER".equals(sort);
            for (var a : args.path("excludeAllergens")) excluded.add(MenuAllergen.valueOf(a.asString("")));
            var sales = menu.sales();
            var categories = menu.categories();
            Comparator<MenuItemResponse> order = switch (sort) {
                case "PRICE_ASC" -> Comparator.comparing(MenuItemResponse::price);
                case "PRICE_DESC" -> Comparator.comparing(MenuItemResponse::price).reversed();
                default -> Comparator.<MenuItemResponse>comparingLong(i -> sales.getOrDefault(i.id(), 0L)).reversed();
            };
            var items = menu.eligible(context).stream()
                    .filter(i -> category == null || category == i.categoryId())
                    .filter(i -> max == null || i.price().compareTo(java.math.BigDecimal.valueOf(max)) <= 0)
                    .filter(i -> !args.has("vegetarian") || args.path("vegetarian").asBoolean() == i.vegetarian())
                    .filter(i -> spice == null || i.spicyLevel() == spice)
                    .filter(i -> excluded.isEmpty() || i.allergensDeclared() && Collections.disjoint(i.allergens(), excluded))
                    .filter(i -> normalize(i.nameVi() + " " + Objects.toString(i.nameEn(), "")).contains(query))
                    .sorted(order).limit(40).toList();
            boolean data = items.stream().anyMatch(i -> sales.containsKey(i.id()));
            hasSales |= data;
            var rows = new ArrayList<Map<String,Object>>();
            for (var i : items) {
                offered.add(i.id());
                Map<String,Object> row = new LinkedHashMap<>();
                row.put("id", i.id());
                row.put("nameVi", i.nameVi());
                row.put("nameEn", i.nameEn());
                row.put("categoryId", i.categoryId());
                row.put("categoryName", categories.get(i.categoryId()));
                row.put("price", i.price());
                row.put("servingSize", i.servingSize());
                row.put("spicyLevel", i.spicyLevel());
                row.put("vegetarian", i.vegetarian());
                row.put("allergensDeclared", i.allergensDeclared());
                row.put("allergens", i.allergens());
                row.put("orderCount", sales.getOrDefault(i.id(), 0L));
                rows.add(row);
            }
            return Map.of("items", rows, "hasSalesData", data,
                    "unavailableFields", List.of("calories", "recipe", "hiddenIngredients", "seasoning"));
        }

        private Object booking(String name, JsonNode args) {
            invalidBooking = true;
            if (!args.isObject() || args.isEmpty()) throw new IllegalArgumentException();
            var size = number(args, "partySize");
            if (size != null && size > 20) return refer();
            if (size != null && size < 1) throw new IllegalArgumentException();
            var day = args.has("date") ? LocalDate.parse(args.get("date").asString("")) : date;
            var hour = args.has("time") ? LocalTime.parse(args.get("time").asString("")) : time;
            if (name.equals("search_tables")) {
                if (day == null || hour == null || size == null) throw new IllegalArgumentException();
                Long area = null;
                if (args.has("areaName")) {
                    String desired = normalize(args.get("areaName").asString(""));
                    area = floor.listAreas(true).stream().filter(a -> normalize(a.name()).equals(desired))
                            .findFirst().orElseThrow(IllegalArgumentException::new).id();
                }
                search = availability.search(day.atTime(hour), size.intValue(), area);
            } else {
                var area = number(args, "areaId");
                var table = number(args, "tableId");
                if (area != null && floor.listAreas(true).stream().noneMatch(a -> a.id() == area.longValue()))
                    throw new IllegalArgumentException();
                if (table != null && floor.listPublicTables(area, null).stream().noneMatch(t -> t.id() == table.longValue()))
                    throw new IllegalArgumentException();
                List<Selection> items = null;
                if (args.has("items")) {
                    if (!args.get("items").isArray() || args.get("items").size() > 30) throw new IllegalArgumentException();
                    items = new ArrayList<>();
                    for (var item : args.get("items")) {
                        Long id = number(item, "menuItemId");
                        Long qty = number(item, "quantity");
                        if (id == null || qty == null || qty < 1 || qty > 50) throw new IllegalArgumentException();
                        items.add(new Selection(id, qty.intValue()));
                    }
                    menu.selected(items, constrained(context));
                }
                draft = new ChatMessageRequest("", null, table, items, null, area);
            }
            date = day;
            time = hour;
            if (size != null) party = size.intValue();
            invalidBooking = false;
            return name.equals("search_tables") ? search : Map.of("draftRequested", true,
                    "authenticated", customer != null, "booked", false);
        }

        private Long number(JsonNode args, String key) {
            if (!args.has(key)) return null;
            var value = args.get(key);
            if (!value.isIntegralNumber() || !value.canConvertToLong()) throw new IllegalArgumentException();
            return value.longValue();
        }

        boolean finish(String raw) {
            String text = raw.strip().replaceFirst("^```(?:json)?\\s*", "")
                    .replaceFirst("```$", "").strip();
            if (text.startsWith("{")) {
                var result = json.readTree(text);
                if (!result.path("reply").isString() || result.size() > 2) return false;
                text = result.path("reply").stringValue();
                var ids = result.path("selectedMenuItemIds");
                for (var id : ids) {
                    if (id.isIntegralNumber() && id.canConvertToLong() && offered.contains(id.longValue()))
                        selected.add(id.longValue());
                }
                unmatched = ids.size() > 0 && selected.isEmpty();
            }
            if (text.contains("<") || text.contains(">")) {
                handoff = true;
                return true;
            }
            String check = withoutPublicDetails(text);
            if (PiiSanitizer.requiresLocalProcessing(check.replaceAll("\\s+", " ").strip())) {
                answer = PiiSanitizer.sanitize(text);
                handoff = true;
                return true;
            }
            answer = text;
            return !answer.isBlank();
        }

        private ChatContext constrained(ChatContext base) {
            var allergens = new HashSet<>(base.excluded());
            allergens.addAll(excluded);
            return new ChatContext(base.english(), base.intent(), base.budget(), base.vegetarian(), base.spice(),
                    Set.copyOf(allergens), base.unknownExclusion(), party == null ? base.partySize() : party,
                    date == null ? base.date() : date, time == null ? base.time() : time, base.evening());
        }

        ChatContext merge(ChatContext base, ChatSessions.State current) {
            stale = !current.equals(state);
            if (stale) return base;
            if (handoff) return constrained(base).withIntent(Intent.HANDOFF);
            var intent = draft != null || search != null || invalidBooking ? Intent.BOOKING
                    : lookup ? Intent.LOOKUP : menuRead ? Intent.MENU : infoRead ? Intent.FAQ : Intent.CHITCHAT;
            return constrained(base).withIntent(intent);
        }
    }
}
