package com.example.backend.menu.controller;

import com.example.backend.menu.dto.MenuCategoryResponse;
import com.example.backend.menu.dto.MenuItemResponse;
import com.example.backend.menu.dto.MenuRequests.CategoryWrite;
import com.example.backend.menu.dto.MenuRequests.ItemWrite;
import com.example.backend.menu.dto.MenuRequests.VisibilityUpdate;
import com.example.backend.menu.service.MenuCategoryService;
import com.example.backend.menu.service.MenuItemService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@Profile("!health")
@RequestMapping("/api/v1/admin/menu")
@SecurityRequirement(name = "bearerAuth")
public class AdminMenuController {

    private final MenuCategoryService categories;
    private final MenuItemService items;

    public AdminMenuController(MenuCategoryService categories, MenuItemService items) {
        this.categories = categories;
        this.items = items;
    }

    @GetMapping("/categories")
    public List<MenuCategoryResponse> listCategories() {
        return categories.listManagedCategories();
    }

    @GetMapping("/categories/{id}")
    public MenuCategoryResponse getCategory(@PathVariable long id) {
        return categories.getCategory(id);
    }

    @PostMapping("/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public MenuCategoryResponse createCategory(@Valid @RequestBody CategoryWrite request) {
        return categories.create(request);
    }

    @PutMapping("/categories/{id}")
    public MenuCategoryResponse updateCategory(@PathVariable long id, @Valid @RequestBody CategoryWrite request) {
        return categories.update(id, request);
    }

    @DeleteMapping("/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategory(@PathVariable long id) {
        categories.delete(id);
    }

    @GetMapping("/items")
    public List<MenuItemResponse> listItems() {
        return items.listManagedItems();
    }

    @GetMapping("/items/{id}")
    public MenuItemResponse getItem(@PathVariable long id) {
        return items.getManagedItem(id);
    }

    @PostMapping("/items")
    @ResponseStatus(HttpStatus.CREATED)
    public MenuItemResponse createItem(@Valid @RequestBody ItemWrite request) {
        return items.create(request);
    }

    @PutMapping("/items/{id}")
    public MenuItemResponse updateItem(@PathVariable long id, @Valid @RequestBody ItemWrite request) {
        return items.update(id, request);
    }

    @PatchMapping("/items/{id}/visibility")
    public MenuItemResponse updateVisibility(@PathVariable long id, @Valid @RequestBody VisibilityUpdate request) {
        return items.updateVisibility(id, request.visible());
    }

    @DeleteMapping("/items/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteItem(@PathVariable long id) {
        items.delete(id);
    }
}
