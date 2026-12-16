package com.example.backend.booking.controller;

import com.example.backend.booking.dto.AvailabilityResponse;
import com.example.backend.booking.service.AvailabilityService;
import com.example.backend.common.exception.ValidationException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/availability")
@Profile("!health")
public class AvailabilityController {

    private static final DateTimeFormatter SEARCH_TIME = DateTimeFormatter
            .ofPattern("uuuu-MM-dd'T'HH:mm", Locale.ROOT).withResolverStyle(ResolverStyle.STRICT);

    private final AvailabilityService availability;

    public AvailabilityController(AvailabilityService availability) {
        this.availability = availability;
    }

    @GetMapping
    @Operation(summary = "Find available tables and alternative slots in restaurant time")
    public AvailabilityResponse search(@RequestParam @Parameter(description = "Date as yyyy-MM-dd") String date,
                                       @RequestParam @Parameter(description = "Time as HH:mm") String time,
                                       @RequestParam int partySize,
                                       @RequestParam(required = false) Long areaId) {
        return availability.search(parseStart(date, time), partySize, areaId);
    }

    private static LocalDateTime parseStart(String date, String time) {
        try {
            return LocalDateTime.parse(date + "T" + time, SEARCH_TIME);
        } catch (DateTimeParseException ex) {
            throw new ValidationException("Invalid date or time",
                    Map.of("date", "Use yyyy-MM-dd", "time", "Use HH:mm"));
        }
    }
}
