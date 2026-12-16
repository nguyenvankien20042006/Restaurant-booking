package com.example.backend.floor.controller;

import com.example.backend.floor.dto.FloorResponses.AreaResponse;
import com.example.backend.floor.dto.FloorResponses.TableResponse;
import com.example.backend.floor.service.FloorService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@Profile("!health")
@RequiredArgsConstructor
public class FloorController {
    private final FloorService floor;

    @GetMapping("/areas")
    public List<AreaResponse> listAreas() {
        return floor.listAreas(true);
    }

    @GetMapping("/tables")
    public List<TableResponse> listTables(@RequestParam(required = false) Long areaId,
                                         @RequestParam(required = false) Integer minCapacity) {
        return floor.listPublicTables(areaId, minCapacity);
    }
}
