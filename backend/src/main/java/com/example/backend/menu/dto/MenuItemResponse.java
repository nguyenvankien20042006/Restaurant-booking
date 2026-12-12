package com.example.backend.menu.dto;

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
        List<MenuAllergen> allergens,
        MenuAvailability availability,
        boolean orderable
) {}
