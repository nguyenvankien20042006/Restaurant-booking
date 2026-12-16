package com.example.backend.operations;

import com.example.backend.booking.dto.FloorMapResponse;
import com.example.backend.booking.dto.StaffReservationResponses.CheckInMatch;
import com.example.backend.booking.service.FloorMapService;
import com.example.backend.booking.service.StaffReservationReadService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.context.annotation.Profile;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@RestController
@RequestMapping("/api/v1/staff")
@Profile("!health")
@SecurityRequirement(name = "bearerAuth")
public class StaffServiceController {
    private final StaffReservationReadService reservations;
    private final FloorMapService floor;

    public StaffServiceController(StaffReservationReadService reservations, FloorMapService floor) {
        this.reservations = reservations;
        this.floor = floor;
    }

    @GetMapping("/check-in/lookup")
    public List<CheckInMatch> lookup(@RequestParam @NotBlank @Size(max = 32) String q) {
        return reservations.lookupForCheckIn(q);
    }

    @GetMapping("/floor-map")
    public FloorMapResponse floorMap(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                     @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.TIME) LocalTime at,
                                     @RequestParam(required = false) @Positive Long areaId) {
        return floor.map(date, at, areaId);
    }
}
