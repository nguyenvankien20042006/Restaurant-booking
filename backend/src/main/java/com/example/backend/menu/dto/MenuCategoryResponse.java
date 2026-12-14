package com.example.backend.menu.dto;

import com.example.backend.menu.entity.MenuCategory;

public record MenuCategoryResponse(long id, String name, String description, int sortOrder, boolean active) {

    public static MenuCategoryResponse from(MenuCategory category) {
        return new MenuCategoryResponse(category.getId(), category.getName(), category.getDescription(),
                category.getSortOrder(), category.isActive());
    }
}
