package com.example.backend.floor.dto;

import com.example.backend.floor.domain.TableStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public final class FloorRequests {
    private FloorRequests() {}

    public record AreaRequest(@NotBlank @Size(max = 120) String name,
                              @Size(max = 500) String description,
                              Integer sortOrder,
                              Boolean active) {}

    public record TableRequest(@NotNull @Positive Long areaId,
                               @NotBlank String code,
                               @NotNull @Min(1) @Max(20) Integer capacity,
                               Integer positionX,
                               Integer positionY,
                               @Size(max = 255) String note) {}

    public record StatusRequest(@NotNull TableStatus status) {}
}
