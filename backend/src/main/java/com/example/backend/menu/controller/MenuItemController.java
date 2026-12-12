package com.example.backend.menu.controller;

import com.example.backend.common.exception.ValidationException;
import com.example.backend.menu.dto.MenuItemResponse;
import com.example.backend.menu.entity.MenuAllergen;
import com.example.backend.menu.service.MenuItemService;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;

@RestController
@Profile("!health")
@RequestMapping("/api/v1/menu/items")
public class MenuItemController {

    private final MenuItemService service;

    public MenuItemController(MenuItemService service) {
        this.service = service;
    }

    @GetMapping
    public List<MenuItemResponse> listItems(
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) Boolean vegetarian,
            @RequestParam(required = false) Set<MenuAllergen> excludeAllergens) {
        if (categoryId != null && categoryId <= 0) {
            throw new ValidationException("categoryId must be positive");
        }
        if ((minPrice != null && minPrice.signum() < 0) || (maxPrice != null && maxPrice.signum() < 0)
                || (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0)) {
            throw new ValidationException("Invalid price range");
        }
        return service.listPublicItems(categoryId, keyword, minPrice, maxPrice, vegetarian,
                excludeAllergens == null ? Set.of() : excludeAllergens);
    }
}
