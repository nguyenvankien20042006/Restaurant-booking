package com.example.backend.chat.service;

import com.example.backend.booking.service.BookingTimePolicy;
import com.example.backend.chat.dto.ChatMessageRequest;
import com.example.backend.chat.dto.ChatMessageResponse;
import com.example.backend.common.config.RestaurantProperties;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:seeded-chat;MODE=MySQL",
        "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.flyway.enabled=false", "spring.jpa.hibernate.ddl-auto=create-drop",
        "app.seed.enabled=true", "logging.level.com.example.backend.chat.service.ChatService=INFO"
})
class SeededChatTests {
    @Autowired ChatService chat;
    @Autowired BookingTimePolicy times;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @MockitoBean LlmAssistantClient port;

    private ChatMessageResponse ask(String prompt, String lang) {
        return chat.reply(new ChatMessageRequest(prompt, null, null, null, lang, null),
                "guest:" + UUID.randomUUID(), null, null);
    }

    @Test
    void comboUsesParsedPartyBudgetAndDietEvenWhenToolOmitsArguments() {
        when(port.generateReply(any(), any(), any(), any())).thenAnswer(invocation -> {
            LlmAssistantClient.Tools tools = invocation.getArgument(3);
            tools.call("suggest_combo", json.createObjectNode());
            return Optional.of("Combo");
        });
        for (int size : List.of(1, 20)) {
            var result = ask("Combo cho " + size + " người", "vi");
            assertFalse(result.handoffToStaff());
            assertTrue(result.cards().size() >= 2);
            for (var item : result.cards()) {
                assertEquals((size + item.servingSize() - 1) / item.servingSize(), item.quantity());
            }
        }
        var family = ask("Mâm cơm gia đình 4 người 500k", "vi");
        assertEquals(4, family.bookingForm().partySize());
        assertWithinBudget(family, 500000);
        var vegetarian = ask("Combo chay 2 người dưới 250k", "vi");
        assertEquals(2, vegetarian.bookingForm().partySize());
        assertWithinBudget(vegetarian, 250000);
        assertTrue(vegetarian.cards().stream().allMatch(ChatMessageResponse.MenuCard::vegetarian));
        clearInvocations(port);
        assertTrue(ask("Combo cho 21 người", "vi").handoffToStaff());
        verifyNoInteractions(port);
    }

    private static void assertWithinBudget(ChatMessageResponse result, long limit) {
        assertTrue(result.cards().size() >= 2);
        var total = result.cards().stream().map(ChatMessageResponse.MenuCard::total).reduce(BigDecimal.ZERO, BigDecimal::add);
        assertTrue(total.compareTo(BigDecimal.valueOf(limit)) <= 0);
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void quickSlotAndTableEditsReplaceOnlyTheDraft() {
        var day = times.now().toLocalDate().plusDays(2);
        var customer = jdbc.queryForObject("select min(id) from users where role='CUSTOMER'", Long.class);
        var owner = "user:" + customer;
        var area = jdbc.queryForObject("select area_id from dining_tables where code='SV-04'", Long.class);
        var table = jdbc.queryForObject("select id from dining_tables where code='SV-04'", Long.class);
        var before = jdbc.queryForObject("select count(*) from reservations", Integer.class);
        var first = chat.reply(new ChatMessageRequest("Bàn SV-04 · " + day + " 18:00 · 4 khách",
                null, table, null, "vi", area), owner, customer, null);
        assertEquals(table, first.draft().table().id());
        var shift = chat.reply(new ChatMessageRequest(day + " 19:00 · 4 khách",
                first.sessionId(), null, null, "vi", area), owner, customer, null);
        assertEquals(19, shift.draft().startTime().getHour());
        assertEquals(4, shift.draft().partySize());
        assertNotEquals(table, shift.draft().table().id());
        var choice = chat.reply(new ChatMessageRequest("Table SV-04 · " + day + " 19:00 · 4 guests",
                first.sessionId(), table, null, "en", area), owner, customer, null);
        assertEquals(table, choice.draft().table().id());
        assertEquals(shift.draft().startTime(), choice.draft().startTime());
        assertNotEquals(shift.draft().draftId(), choice.draft().draftId());
        assertEquals(before, jdbc.queryForObject("select count(*) from reservations", Integer.class));
        verifyNoInteractions(port);
    }

    @Test
    @ExtendWith(OutputCaptureExtension.class)
    void onlyTechnicalFieldsAreLoggedEvenOnProviderFailure(CapturedOutput output) {
        when(port.generateReply(any(), any(), any(), any())).thenAnswer(invocation -> {
            LlmAssistantClient.Tools tools = invocation.getArgument(3);
            for (int i = 0; i < 3; i++) tools.call("suggest_combo", json.createObjectNode());
            assertTrue(json.valueToTree(tools.call("get_menu", json.createObjectNode())).has("error"));
            return Optional.empty();
        });
        ask("Combo cho 2 người", "vi");
        ask("My reservations", "en");
        var lines = output.getOut().lines().filter(line -> line.contains("intent=") && line.contains("toolCalls="))
                .map(line -> line.substring(line.indexOf("intent="))).toList();
        assertEquals(2, lines.size());
        assertTrue(lines.get(0).matches("intent=MENU lang=vi toolCalls=3 cardsCount=[0-9]+ comboUsed=true "
                + "fallback=true llmUnavailable=true handoff=false latencyMs=[0-9]+"));
        assertTrue(lines.get(1).matches("intent=LOOKUP lang=en toolCalls=0 cardsCount=0 comboUsed=false "
                + "fallback=false llmUnavailable=false handoff=false latencyMs=[0-9]+"));
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "MOC_CHAT_LIVE", matches = "true")
    void liveSeededConcierge() {
        assertEquals(34, jdbc.queryForObject("select count(*) from menu_items", Integer.class));
        var config = new RestaurantProperties.LlmProperties("gemini", System.getenv("GEMINI_API_KEY"),
                "gemini-3.5-flash-lite", "https://generativelanguage.googleapis.com/v1beta/models", 5000, 10);
        assertTrue(config.hasRealApiKey());
        var client = new GeminiLlmAssistantClient(new RestaurantProperties(null, null, config));
        var calls = new ArrayList<String>();
        var names = GeminiFunctions.DECLARATIONS.stream().map(d -> d.get("name")).toList();
        when(port.generateReply(any(), any(), any(), any())).thenAnswer(invocation -> {
            LlmAssistantClient.Tools tools = invocation.getArgument(3);
            return client.generateReply(invocation.getArgument(0), invocation.getArgument(1), invocation.getArgument(2),
                    (name, args) -> {
                        calls.add(names.contains(name) ? name : "unknown");
                        return tools.call(name, args);
                    });
        });
        var questions = List.of("Gợi ý các món bán chạy nhất", "Thực đơn", "Trời lạnh ăn gì?",
                "Combo 4 người dưới 500k", "Show me vegetarian dishes",
                "Giờ mở cửa và tìm bàn cho 4 người ngày mai 19:00");
        var times = new ArrayList<Long>();
        int passed = 0;
        for (int i = 0; i < questions.size(); i++) {
            calls.clear();
            long start = System.nanoTime();
            var result = ask(questions.get(i), i == 4 ? "en" : "vi");
            long ms = Duration.ofNanos(System.nanoTime() - start).toMillis();
            times.add(ms);
            var cards = result.cards();
            boolean ok = !result.llmUnavailable() && !result.handoffToStaff() && calls.size() <= 3 && switch (i) {
                case 3 -> calls.contains("suggest_combo") && cards.size() >= 2
                        && result.reply().matches("(?s).*[0-9]+[.][0-9]{3} VND.*")
                        && cards.stream().map(ChatMessageResponse.MenuCard::total).reduce(BigDecimal.ZERO, BigDecimal::add)
                            .compareTo(BigDecimal.valueOf(500000)) <= 0;
                case 4 -> !cards.isEmpty() && result.language().equals("en") && cards.stream().allMatch(card ->
                        card.vegetarian() && card.description() != null && card.description().equals(jdbc.queryForObject(
                                "select description_en from menu_items where id=?", String.class, card.menuItemId())));
                case 5 -> calls.containsAll(List.of("get_restaurant_info", "search_tables"))
                        && result.availability() != null && result.availability().partySize() == 4
                        && result.availability().startTime().getHour() == 19;
                default -> calls.contains("get_menu") && !cards.isEmpty();
            };
            if (ok) passed++;
            System.out.printf("MOC_LIVE case=%d passed=%b latencyMs=%d cardsCount=%d tools=%s offline=%b%n",
                    i + 1, ok, ms, cards.size(), String.join(",", calls), result.llmUnavailable());
        }
        Collections.sort(times);
        System.out.printf("MOC_LIVE passed=%d/6 p50=%d p95=%d%n", passed, (times.get(2) + times.get(3)) / 2, times.get(5));
        assertEquals(6, passed);
    }
}
