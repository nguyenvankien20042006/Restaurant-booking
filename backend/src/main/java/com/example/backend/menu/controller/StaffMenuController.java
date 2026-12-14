package com.example.backend.menu.controller;

import com.example.backend.menu.dto.MenuItemResponse;
import com.example.backend.menu.dto.MenuRequests.AvailabilityUpdate;
import com.example.backend.menu.service.MenuItemService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@Profile("!health")
@RequestMapping("/api/v1/staff/menu/items")
@SecurityRequirement(name = "bearerAuth")
public class StaffMenuController {

    private final MenuItemService items;

    public StaffMenuController(MenuItemService items) {
        this.items = items;
    }

    @GetMapping
    public List<MenuItemResponse> listItems() {
        return items.listManagedItems();
    }

    @PatchMapping("/{id}/availability")
    public MenuItemResponse updateAvailability(@PathVariable long id, @Valid @RequestBody AvailabilityUpdate request) {
        return items.updateAvailability(id, request.availability());
    }
}
