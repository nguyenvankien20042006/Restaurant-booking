package com.example.backend.menu.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.example.backend.menu.entity.MenuAllergen;
import com.example.backend.menu.entity.MenuAvailability;

import java.math.BigDecimal;
import java.util.List;

public record MenuItemResponse(
        long id,
        long categoryId,
        String nameVi,
        String nameEn,
        BigDecimal price,
        String imageUrl,
        int spicyLevel,
        int servingSize,
        boolean vegetarian,
        boolean allergensDeclared,
        List<MenuAllergen> allergens,
        MenuAvailability availability,
        boolean visible,
        boolean orderable,
        String description,
        String descriptionEn,
        String tags
) {
    @JsonProperty(value = "priceExact", access = JsonProperty.Access.READ_ONLY)
    public String priceExact() {
        return price.toPlainString();
    }
}
