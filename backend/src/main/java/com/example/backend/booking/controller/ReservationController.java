package com.example.backend.booking.controller;

import com.example.backend.booking.dto.ReservationActionRequests.CustomerCancellation;
import com.example.backend.booking.dto.ReservationCreateRequest;
import com.example.backend.booking.dto.ReservationItemsUpdateRequest;
import com.example.backend.booking.dto.ReservationResponse;
import com.example.backend.booking.dto.ReservationResponse.CustomerPage;
import com.example.backend.booking.entity.ReservationStatus;
import com.example.backend.booking.service.ReservationCreationService;
import com.example.backend.booking.service.ReservationItemsUpdateService;
import com.example.backend.booking.service.ReservationLifecycleService;
import com.example.backend.booking.service.ReservationReadService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;

@RestController
@RequestMapping("/api/v1/reservations")
@Profile("!health")
@SecurityRequirement(name = "bearerAuth")
public class ReservationController {

    private final ReservationCreationService creation;
    private final ReservationReadService read;
    private final ReservationItemsUpdateService itemsUpdate;
    private final ReservationLifecycleService lifecycle;

    public ReservationController(ReservationCreationService creation, ReservationReadService read,
                                 ReservationItemsUpdateService itemsUpdate, ReservationLifecycleService lifecycle) {
        this.creation = creation;
        this.read = read;
        this.itemsUpdate = itemsUpdate;
        this.lifecycle = lifecycle;
    }

    @PostMapping("/{id}/cancel")
    public ReservationResponse cancel(@AuthenticationPrincipal Long customerId, @PathVariable long id,
                                      @Valid @RequestBody(required = false) CustomerCancellation request) {
        return lifecycle.cancelByCustomer(id, customerId, request == null ? null : request.reason());
    }

    @PostMapping
    @Operation(summary = "Create a reservation or replay the result of a completed request")
    public ResponseEntity<ReservationResponse> create(@AuthenticationPrincipal Long customerId,
                                                      @Parameter(required = true, description = "UUID v4")
                                                      @RequestHeader(name = "Idempotency-Key", required = false) String key,
                                                      @Valid @RequestBody ReservationCreateRequest request) {
        var result = creation.create(customerId, key, request);
        var response = result.reservation();
        return ResponseEntity.status(result.replayed() ? HttpStatus.OK : HttpStatus.CREATED)
                .location(URI.create("/api/v1/reservations/" + response.code()))
                .body(response);
    }

    @PutMapping("/{id}/items")
    @Operation(summary = "Replace the reservation's pre-order items at least 120 minutes before arrival")
    public ReservationResponse updateItems(@AuthenticationPrincipal Long customerId, @PathVariable long id,
                                           @Valid @RequestBody ReservationItemsUpdateRequest request) {
        return itemsUpdate.update(customerId, id, request);
    }

    @GetMapping("/me")
    public CustomerPage list(@AuthenticationPrincipal Long customerId,
                             @RequestParam(required = false) ReservationStatus status,
                             @RequestParam(defaultValue = "0") int page) {
        return read.list(customerId, status, page);
    }

    @GetMapping("/{code}")
    public ReservationResponse detail(@AuthenticationPrincipal Long viewerId, Authentication authentication,
                                      @PathVariable String code) {
        boolean staff = authentication.getAuthorities().stream().anyMatch(authority ->
                "ROLE_ADMIN".equals(authority.getAuthority()) || "ROLE_RECEPTIONIST".equals(authority.getAuthority()));
        return read.detail(viewerId, staff, code);
    }
}
