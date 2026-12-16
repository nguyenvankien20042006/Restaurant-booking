package com.example.backend.operations;

import com.example.backend.booking.dto.ReservationActionRequests.ChangeTable;
import com.example.backend.booking.dto.ReservationActionRequests.StaffReason;
import com.example.backend.booking.dto.ReservationResponse;
import com.example.backend.booking.dto.StaffReservationResponses.Detail;
import com.example.backend.booking.dto.StaffReservationResponses.Log;
import com.example.backend.booking.dto.StaffReservationResponses.Page;
import com.example.backend.booking.entity.ReservationStatus;
import com.example.backend.booking.service.ReservationLifecycleService;
import com.example.backend.booking.service.ReservationLifecycleService.Actor;
import com.example.backend.booking.service.StaffReservationReadService;
import com.example.backend.iam.domain.UserRole;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.context.annotation.Profile;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/staff/reservations")
@Profile("!health")
@SecurityRequirement(name = "bearerAuth")
public class StaffReservationController {
    private final StaffReservationReadService read;
    private final ReservationLifecycleService lifecycle;

    public StaffReservationController(StaffReservationReadService read, ReservationLifecycleService lifecycle) {
        this.read = read;
        this.lifecycle = lifecycle;
    }

    @GetMapping
    public Page list(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                     @RequestParam(required = false) ReservationStatus status,
                     @RequestParam(required = false) @Positive Long areaId,
                     @RequestParam(required = false) @Size(max = 255) String keyword,
                     @RequestParam(defaultValue = "0") int page) {
        return read.list(date, status, areaId, keyword, page);
    }

    @GetMapping("/{id}")
    public Detail detail(@PathVariable long id) {
        return read.detail(id);
    }

    @GetMapping("/{id}/logs")
    public List<Log> logs(@PathVariable long id) {
        return read.history(id);
    }

    @PostMapping("/{id}/confirm")
    public ReservationResponse confirm(@PathVariable long id, @AuthenticationPrincipal Long actorId,
                                       HttpServletRequest caller) {
        return lifecycle.confirm(id, actor(actorId, caller));
    }

    @PostMapping("/{id}/reject")
    public ReservationResponse reject(@PathVariable long id, @AuthenticationPrincipal Long actorId,
                                      @Valid @RequestBody StaffReason request, HttpServletRequest caller) {
        return lifecycle.reject(id, actor(actorId, caller), request.reason());
    }

    @PostMapping("/{id}/cancel")
    public ReservationResponse cancel(@PathVariable long id, @AuthenticationPrincipal Long actorId,
                                      @Valid @RequestBody StaffReason request, HttpServletRequest caller) {
        return lifecycle.cancelByStaff(id, actor(actorId, caller), request.reason());
    }

    @PostMapping("/{id}/change-table")
    public ReservationResponse changeTable(@PathVariable long id, @AuthenticationPrincipal Long actorId,
                                           @Valid @RequestBody ChangeTable request, HttpServletRequest caller) {
        return lifecycle.changeTable(id, actor(actorId, caller), request.tableId().longValueExact());
    }

    @PostMapping("/{id}/check-in")
    public ReservationResponse checkIn(@PathVariable long id, @AuthenticationPrincipal Long actorId,
                                       HttpServletRequest caller) {
        return lifecycle.checkIn(id, actor(actorId, caller));
    }

    @PostMapping("/{id}/complete")
    public ReservationResponse complete(@PathVariable long id, @AuthenticationPrincipal Long actorId,
                                        HttpServletRequest caller) {
        return lifecycle.complete(id, actor(actorId, caller));
    }

    private static Actor actor(long id, HttpServletRequest caller) {
        return new Actor(id, caller.isUserInRole("ADMIN") ? UserRole.ADMIN : UserRole.RECEPTIONIST);
    }
}
