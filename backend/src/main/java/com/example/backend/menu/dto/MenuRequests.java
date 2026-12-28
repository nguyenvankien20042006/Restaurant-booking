package com.example.backend.menu.dto;

import com.example.backend.menu.entity.MenuAllergen;
import com.example.backend.menu.entity.MenuAvailability;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.Set;

public final class MenuRequests {

    private MenuRequests() {}

    public record CategoryWrite(
            @NotBlank @Size(max = 255) String name,
            @Size(max = 1000) String description,
            Integer sortOrder,
            Boolean active
    ) {
        public CategoryWrite {
            name = strip(name);
            description = strip(description);
        }
    }

    public record ItemWrite(
            @NotNull @Positive Long categoryId,
            @NotBlank @Size(max = 255) String nameVi,
            @Size(max = 255) String nameEn,
            @NotNull @Positive @Digits(integer = 15, fraction = 4) BigDecimal price,
            @Size(max = 500) String imageUrl,
            @Min(0) @Max(3) Integer spicyLevel,
            @Min(1) @Max(20) Integer servingSize,
            Boolean vegetarian,
            Boolean allergensDeclared,
            Set<@NotNull MenuAllergen> allergens,
            MenuAvailability availability,
            Boolean visible,
            @Size(max = 400) String description,
            @Size(max = 400) String descriptionEn,
            @Size(max = 255) String tags
    ) {
        public ItemWrite {
            nameVi = strip(nameVi);
            nameEn = strip(nameEn);
            imageUrl = strip(imageUrl);
        }
    }

    public record AvailabilityUpdate(@NotNull MenuAvailability availability) {}

    public record VisibilityUpdate(@NotNull Boolean visible) {}

    private static String strip(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }
}
