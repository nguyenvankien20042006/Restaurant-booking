package com.example.backend.floor.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "areas", uniqueConstraints = @UniqueConstraint(name = "uk_floor_area_name", columnNames = "name"))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Area {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 500)
    private String description;

    @Column(nullable = false)
    private int sortOrder;

    @Column(nullable = false)
    private boolean active;

    private LocalDateTime deletedAt;

    public Area(String name, String description, int sortOrder, boolean active) {
        update(name, description, sortOrder, active);
    }

    public void update(String name, String description, int sortOrder, boolean active) {
        this.name = name;
        this.description = description;
        this.sortOrder = sortOrder;
        this.active = active;
    }

    public void archive(LocalDateTime now) {
        active = false;
        deletedAt = now;
    }
}
