package com.example.backend.menu.service;

import com.example.backend.booking.service.ReservationItemService;
import com.example.backend.common.exception.ConflictException;
import com.example.backend.common.exception.ResourceNotFoundException;
import com.example.backend.common.exception.ValidationException;
import com.example.backend.menu.dto.MenuItemResponse;
import com.example.backend.menu.dto.MenuRequests.ItemWrite;
import com.example.backend.menu.entity.MenuAllergen;
import com.example.backend.menu.entity.MenuAvailability;
import com.example.backend.menu.entity.MenuCategory;
import com.example.backend.menu.entity.MenuItem;
import com.example.backend.menu.repository.MenuCategoryRepository;
import com.example.backend.menu.repository.MenuItemRepository;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.net.URI;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Collection;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
@Profile("!health")
@Transactional(readOnly = true)
public class MenuItemService {

    private final MenuItemRepository repository;
    private final MenuCategoryRepository categories;
    private final ReservationItemService reservationItems;
    private final Clock clock;

    public MenuItemService(MenuItemRepository repository, MenuCategoryRepository categories,
                           ReservationItemService reservationItems, Clock clock) {
        this.repository = repository;
        this.categories = categories;
        this.reservationItems = reservationItems;
        this.clock = clock;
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

    public MenuItemResponse getPublicItem(long id) {
        return repository.findPublicItem(id).map(MenuItemService::toResponse)
                .orElseThrow(MenuItemService::notFound);
    }

    public List<MenuItemResponse> listManagedItems() {
        return repository.findByDeletedAtIsNullOrderByCategorySortOrderAscNameViAscIdAsc().stream()
                .map(MenuItemService::toResponse).toList();
    }

    public MenuItemResponse getManagedItem(long id) {
        return repository.findByIdAndDeletedAtIsNull(id).map(MenuItemService::toResponse)
                .orElseThrow(MenuItemService::notFound);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public List<BookingItem> lockBookingItems(Collection<Long> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        return repository.findForBooking(ids).stream().map(MenuItemService::bookingItem).toList();
    }

    public List<BookingItem> findBookingItems(Collection<Long> ids) {
        return ids.isEmpty() ? List.of()
                : repository.findByIdInAndDeletedAtIsNull(ids).stream().map(MenuItemService::bookingItem).toList();
    }

    private static BookingItem bookingItem(MenuItem item) {
        return new BookingItem(item.getId(), item.getNameVi(), item.getPrice(), item.isPublished(), item.getAvailability());
    }

    public record BookingItem(long id, String name, BigDecimal price, boolean published, MenuAvailability availability) {}

    @Transactional
    public MenuItemResponse create(ItemWrite request) {
        MenuCategory category = lockCategory(request.categoryId());
        return save(new MenuItem(category), category, request);
    }

    @Transactional
    public MenuItemResponse update(long id, ItemWrite request) {
        MenuCategory category = lockCategory(request.categoryId());
        return save(lockItem(id), category, request);
    }

    @Transactional
    public MenuItemResponse updateAvailability(long id, MenuAvailability availability) {
        MenuItem item = lockItem(id);
        item.updateAvailability(availability);
        return toResponse(item);
    }

    @Transactional
    public MenuItemResponse updateVisibility(long id, boolean visible) {
        MenuItem item = lockItem(id);
        item.updateVisibility(visible);
        return toResponse(item);
    }

    @Transactional
    public void delete(long id) {
        MenuItem item = lockItem(id);
        if (reservationItems.referencesMenuItem(id)) {
            item.archive(LocalDateTime.now(clock.withZone(ZoneId.of("Asia/Ho_Chi_Minh"))));
        } else {
            repository.delete(item);
        }
    }

    private MenuItemResponse save(MenuItem item, MenuCategory category, ItemWrite request) {
        if (repository.hasAnotherWithName(category.getId(), request.nameVi(), item.getId())) {
            throw duplicateName();
        }
        validateImageUrl(request.imageUrl());
        updateAllergens(item, request);
        item.updateMenuCopy(request.description(), request.descriptionEn(), request.tags());
        item.updateDetails(category, request.nameVi(), request.nameEn(), request.price(), request.imageUrl(),
                request.spicyLevel() == null ? item.getSpicyLevel() : request.spicyLevel(),
                request.servingSize() == null ? item.getServingSize() : request.servingSize(),
                request.vegetarian() == null ? item.isVegetarian() : request.vegetarian());
        if (request.availability() != null) {
            item.updateAvailability(request.availability());
        }
        if (request.visible() != null) {
            item.updateVisibility(request.visible());
        }
        try {
            return toResponse(repository.saveAndFlush(item));
        } catch (DataIntegrityViolationException ex) {
            if (MenuNameConflict.isDuplicate(ex)) {
                throw duplicateName();
            }
            throw ex;
        }
    }

    private static void updateAllergens(MenuItem item, ItemWrite request) {
        if (request.allergensDeclared() == null && request.allergens() == null) {
            return;
        }
        boolean declared = request.allergensDeclared() == null ? item.isAllergensDeclared() : request.allergensDeclared();
        if (!declared && request.allergens() != null && !request.allergens().isEmpty()) {
            throw new ValidationException("Validation failed", Map.of("allergens", "Declare allergens before supplying codes"));
        }
        Set<MenuAllergen> allergens = request.allergens() != null ? request.allergens()
                : declared ? Set.copyOf(item.getAllergens()) : Set.of();
        item.declareAllergens(declared, allergens);
    }

    private static void validateImageUrl(String imageUrl) {
        if (imageUrl == null) {
            return;
        }
        try {
            URI uri = URI.create(imageUrl);
            if ("https".equals(uri.getScheme()) && uri.getHost() != null && uri.getRawUserInfo() == null) {
                return;
            }
        } catch (IllegalArgumentException ignored) {
            // Report invalid URI syntax through the standard validation response.
        }
        throw new ValidationException("Validation failed", Map.of("imageUrl", "Use an absolute HTTPS URL"));
    }

    private MenuItem lockItem(long id) {
        return repository.findForUpdate(id).orElseThrow(MenuItemService::notFound);
    }

    private MenuCategory lockCategory(long id) {
        return categories.findForUpdate(id).orElseThrow(MenuCategoryService::notFound);
    }

    private static ResourceNotFoundException notFound() {
        return new ResourceNotFoundException("RESOURCE_NOT_FOUND", "Menu item not found");
    }

    private static ConflictException duplicateName() {
        return new ConflictException("MENU_ITEM_NAME_EXISTS", "Vietnamese menu item name already exists in this category");
    }

    private static MenuItemResponse toResponse(MenuItem item) {
        return new MenuItemResponse(item.getId(), item.getCategory().getId(), item.getNameVi(),
                item.getNameEn(), item.getPrice(), item.getImageUrl(), item.getSpicyLevel(),
                item.getServingSize(), item.isVegetarian(), item.isAllergensDeclared(),
                item.isAllergensDeclared() ? item.getAllergens().stream().sorted().toList() : null,
                item.getAvailability(), item.isVisible(), item.isOrderable(), item.getDescription(), item.getDescriptionEn(), item.getTags());
    }
}
