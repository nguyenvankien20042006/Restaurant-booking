package com.example.backend.floor.controller;

import com.example.backend.floor.dto.FloorRequests.AreaRequest;
import com.example.backend.floor.dto.FloorRequests.StatusRequest;
import com.example.backend.floor.dto.FloorRequests.TableRequest;
import com.example.backend.floor.dto.FloorResponses.AreaResponse;
import com.example.backend.floor.dto.FloorResponses.StatusResponse;
import com.example.backend.floor.dto.FloorResponses.TableResponse;
import com.example.backend.floor.service.FloorService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin")
@Profile("!health")
@RequiredArgsConstructor
@SecurityRequirement(name = "bearerAuth")
public class AdminFloorController {
    private final FloorService floor;

    @GetMapping("/areas")
    public List<AreaResponse> listAreas() {
        return floor.listAreas(false);
    }

    @GetMapping("/areas/{id}")
    public AreaResponse getArea(@PathVariable long id) {
        return floor.getArea(id);
    }

    @PostMapping("/areas")
    @ResponseStatus(HttpStatus.CREATED)
    public AreaResponse createArea(@Valid @RequestBody AreaRequest request) {
        return floor.createArea(request);
    }

    @PutMapping("/areas/{id}")
    public AreaResponse updateArea(@PathVariable long id, @Valid @RequestBody AreaRequest request) {
        return floor.updateArea(id, request);
    }

    @DeleteMapping("/areas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteArea(@PathVariable long id) {
        floor.deleteArea(id);
    }

    @GetMapping("/tables")
    public List<TableResponse> listTables() {
        return floor.listAdminTables();
    }

    @GetMapping("/tables/{id}")
    public TableResponse getTable(@PathVariable long id) {
        return floor.getTable(id);
    }

    @PostMapping("/tables")
    @ResponseStatus(HttpStatus.CREATED)
    public TableResponse createTable(@Valid @RequestBody TableRequest request) {
        return floor.createTable(request);
    }

    @PutMapping("/tables/{id}")
    public TableResponse updateTable(@PathVariable long id, @Valid @RequestBody TableRequest request) {
        return floor.updateTable(id, request);
    }

    @PatchMapping("/tables/{id}/status")
    public StatusResponse changeStatus(@PathVariable long id, @Valid @RequestBody StatusRequest request) {
        return floor.changeTableStatus(id, request.status());
    }

    @DeleteMapping("/tables/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTable(@PathVariable long id) {
        floor.deleteTable(id);
    }
}
