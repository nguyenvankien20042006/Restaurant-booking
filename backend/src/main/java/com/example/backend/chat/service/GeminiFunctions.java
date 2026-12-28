package com.example.backend.chat.service;

import com.example.backend.menu.entity.MenuAllergen;

import java.util.List;
import java.util.Map;

final class GeminiFunctions {
    private static final Map<String,String> INT = Map.of("type", "INTEGER");
    private static final Map<String,String> TEXT = Map.of("type", "STRING");
    private static final Map<String,Object> ALLERGENS = Map.of("type", "ARRAY", "items",
            Map.of("type", "STRING", "enum", MenuAllergen.values()));
    private static final Map<String,Object> ITEMS = Map.of("type", "ARRAY", "items",
            object(Map.of("menuItemId", INT, "quantity", INT), "menuItemId", "quantity"));

    static final List<Map<String,Object>> DECLARATIONS = List.of(
            tool("get_menu", "Available dishes. Query matches names, descriptions and tags. Omit query for open requests. Prices in VND.",
                    Map.of("query", TEXT, "categoryId", INT, "maxPrice", INT,
                            "vegetarian", Map.of("type", "BOOLEAN"), "spiceLevel", INT,
                            "excludeAllergens", ALLERGENS,
                            "sortBy", Map.of("type", "STRING", "enum", List.of("BEST_SELLER","PRICE_ASC","PRICE_DESC")))),
            tool("suggest_combo", "Balanced group meal. partySize 1-20, budget is the positive total in VND.",
                    Map.of("partySize", INT, "budget", INT, "vegetarian", Map.of("type", "BOOLEAN"),
                            "spiceLevel", INT, "excludeAllergens", ALLERGENS)),
            tool("get_restaurant_info", "Official policies, hours, amenities and contact details.", Map.of()),
            tool("search_tables", "Search free tables and alternatives. YYYY-MM-DD, HH:mm.",
                    Map.of("date", TEXT, "time", TEXT, "partySize", INT, "areaName", TEXT), "date","time","partySize"),
            tool("get_my_reservations", "Check signed-in guest's upcoming bookings only.", Map.of()),
            tool("set_draft", "Propose draft only. YYYY-MM-DD, HH:mm. Omit unchanged fields. items replaces cart.",
                    Map.of("date", TEXT, "time", TEXT, "partySize", INT, "areaId", INT, "tableId", INT, "items", ITEMS)),
            tool("handoff_to_staff", "Refer to reception.", Map.of("reason", TEXT), "reason"));

    private static Map<String,Object> object(Map<String,?> properties, String... required) {
        return Map.of("type","OBJECT", "properties", properties, "required", List.of(required));
    }

    private static Map<String,Object> tool(String name, String description, Map<String,?> props, String... required) {
        if (props.isEmpty()) return Map.of("name", name, "description", description);
        return Map.of("name", name, "description", description, "parameters", object(props, required));
    }
}
