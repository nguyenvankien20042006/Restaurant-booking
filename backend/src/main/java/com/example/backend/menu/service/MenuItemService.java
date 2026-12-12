package com.example.backend.menu.service;

import com.example.backend.menu.dto.MenuItemResponse;
import com.example.backend.menu.entity.MenuAllergen;
import com.example.backend.menu.entity.MenuAvailability;
import com.example.backend.menu.entity.MenuItem;
import com.example.backend.menu.repository.MenuItemRepository;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@Profile("!health")
@Transactional(readOnly = true)
public class MenuItemService {

    private final MenuItemRepository repository;

    public MenuItemService(MenuItemRepository repository) {
        this.repository = repository;
    }

    public List<MenuItemResponse> listPublicItems(
            Long categoryId, String keyword, BigDecimal minPrice, BigDecimal maxPrice,
            Boolean vegetarian, Set<MenuAllergen> excludedAllergens) {
        String namePattern = keyword == null || keyword.isBlank() ? null
                : "%" + keyword.strip().toLowerCase(Locale.ROOT)
                        .replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";

        return repository.findPublicItems(categoryId, namePattern, minPrice, maxPrice, vegetarian)
                .stream()
                .filter(item -> excludedAllergens.isEmpty() || (item.isAllergensDeclared()
                        && Collections.disjoint(item.getAllergens(), excludedAllergens)))
                .map(MenuItemService::toResponse)
                .toList();
    }

    private static MenuItemResponse toResponse(MenuItem item) {
        return new MenuItemResponse(item.getId(), item.getCategory().getId(), item.getNameVi(),
                item.getNameEn(), item.getPrice(), item.getImageUrl(), item.getSpicyLevel(),
                item.getServingSize(), item.isVegetarian(),
                item.isAllergensDeclared() ? item.getAllergens().stream().sorted().toList() : null,
                item.getAvailability(), item.getAvailability() == MenuAvailability.AVAILABLE);
    }
}
