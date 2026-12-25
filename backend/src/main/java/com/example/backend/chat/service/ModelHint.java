package com.example.backend.chat.service;

import com.example.backend.chat.dto.ChatMessageResponse.Intent;
import com.example.backend.chat.service.RestaurantKnowledge.Topic;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.StreamSupport;

/** The only values that cross the model boundary are enum names. No free text or IDs. */
record ModelHint(Intent intent, Slot slot, List<Topic> knowledgeTopics) {
    enum Slot { NONE, GREETING, THANKS, CAPABILITIES, VEGETARIAN, MILD, NOT_SPICY }
    private static final JsonMapper STRICT = JsonMapper.builder()
            .enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS).build();

    static Map<String, Object> schema() {
        return Map.of("type", "object", "additionalProperties", false,
                "properties", Map.of("intent", choices(Intent.values()), "slot", choices(Slot.values()),
                        "knowledgeTopics", Map.of("type", "array", "maxItems", 3, "items", choices(Topic.values()))),
                "required", List.of("intent", "slot", "knowledgeTopics"));
    }

    private static Map<String, Object> choices(Enum<?>[] values) {
        return Map.of("type", "string", "enum", Arrays.stream(values).map(Enum::name).toList());
    }

    static Optional<ModelHint> parse(String raw) {
        if (raw == null || raw.length() > 400) return Optional.empty();
        try {
            var node = STRICT.readTree(raw);
            var topics = node.path("knowledgeTopics");
            if (!node.isObject() || node.size() != 3 || !topics.isArray() || topics.size() > 3) return Optional.empty();
            var intent = Intent.valueOf(node.path("intent").asString(""));
            var slot = Slot.valueOf(node.path("slot").asString(""));
            var values = StreamSupport.stream(topics.spliterator(), false)
                    .map(t -> Topic.valueOf(t.asString(""))).distinct().toList();
            if ((intent == Intent.FAQ && values.isEmpty()) || (intent != Intent.FAQ && !values.isEmpty())) return Optional.empty();
            return Optional.of(new ModelHint(intent, slot, values));
        } catch (tools.jackson.core.JacksonException | IllegalArgumentException invalid) {
            return Optional.empty();
        }
    }
}
