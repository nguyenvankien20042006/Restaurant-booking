package com.example.backend.menu.service;

import com.example.backend.common.exception.ConflictException;
import com.example.backend.common.exception.ResourceNotFoundException;
import com.example.backend.menu.dto.MenuCategoryResponse;
import com.example.backend.menu.dto.MenuRequests.CategoryWrite;
import com.example.backend.menu.entity.MenuCategory;
import com.example.backend.menu.repository.MenuCategoryRepository;
import com.example.backend.menu.repository.MenuItemRepository;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

@Service
@Profile("!health")
@Transactional(readOnly = true)
public class MenuCategoryService {

    private final MenuCategoryRepository categories;
    private final MenuItemRepository items;
    private final Clock clock;

    public MenuCategoryService(MenuCategoryRepository categories, MenuItemRepository items, Clock clock) {
        this.categories = categories;
        this.items = items;
        this.clock = clock;
    }

    public List<MenuCategoryResponse> listPublicCategories() {
        return categories.findByActiveTrueAndDeletedAtIsNullOrderBySortOrderAscIdAsc()
                .stream().map(MenuCategoryResponse::from).toList();
    }

    public List<MenuCategoryResponse> listManagedCategories() {
        return categories.findByDeletedAtIsNullOrderBySortOrderAscIdAsc()
                .stream().map(MenuCategoryResponse::from).toList();
    }

    public MenuCategoryResponse getCategory(long id) {
        return categories.findByIdAndDeletedAtIsNull(id).map(MenuCategoryResponse::from)
                .orElseThrow(MenuCategoryService::notFound);
    }

    @Transactional
    public MenuCategoryResponse create(CategoryWrite request) {
        ensureUniqueName(request.name(), null);
        MenuCategory category = new MenuCategory(request.name(), request.description(),
                request.sortOrder() == null ? 0 : request.sortOrder(), !Boolean.FALSE.equals(request.active()));
        return save(category);
    }

    @Transactional
    public MenuCategoryResponse update(long id, CategoryWrite request) {
        MenuCategory category = categories.findForUpdate(id).orElseThrow(MenuCategoryService::notFound);
        ensureUniqueName(request.name(), id);
        category.update(request.name(), request.description(),
                request.sortOrder() == null ? category.getSortOrder() : request.sortOrder(),
                request.active() == null ? category.isActive() : request.active());
        return save(category);
    }

    @Transactional
    public void delete(long id) {
        MenuCategory category = categories.findForUpdate(id).orElseThrow(MenuCategoryService::notFound);
        if (items.existsByCategoryIdAndDeletedAtIsNull(id)) {
            throw new ConflictException("MENU_CATEGORY_NOT_EMPTY", "Delete or move the remaining menu items first");
        }
        if (items.existsByCategoryId(id)) {
            category.archive(LocalDateTime.now(clock.withZone(ZoneId.of("Asia/Ho_Chi_Minh"))));
        } else {
            categories.delete(category);
        }
    }

    private void ensureUniqueName(String name, Long id) {
        if (categories.hasAnotherWithName(name, id)) {
            throw duplicateName();
        }
    }

    private MenuCategoryResponse save(MenuCategory category) {
        try {
            return MenuCategoryResponse.from(categories.saveAndFlush(category));
        } catch (DataIntegrityViolationException ex) {
            if (MenuNameConflict.isDuplicate(ex)) {
                throw duplicateName();
            }
            throw ex;
        }
    }

    static ResourceNotFoundException notFound() {
        return new ResourceNotFoundException("RESOURCE_NOT_FOUND", "Menu category not found");
    }

    private static ConflictException duplicateName() {
        return new ConflictException("MENU_CATEGORY_NAME_EXISTS", "Menu category name already exists");
    }
}
