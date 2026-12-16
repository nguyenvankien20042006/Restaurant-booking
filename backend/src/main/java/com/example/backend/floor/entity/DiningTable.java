package com.example.backend.floor.entity;

import com.example.backend.floor.domain.TableStatus;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Entity
@Table(name = "dining_tables", uniqueConstraints = @UniqueConstraint(name = "uk_floor_table_code", columnNames = "code"))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DiningTable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "area_id", nullable = false)
    private Area area;

    @Column(nullable = false, length = 20)
    private String code;

    @Column(nullable = false)
    private int capacity;

    @Column(name = "position_x")
    private Integer positionX;

    @Column(name = "position_y")
    private Integer positionY;

    @Column(length = 255)
    private String note;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 16)
    private TableStatus status;

    private LocalDateTime deletedAt;

    public DiningTable(Area area, String code, int capacity, Integer positionX, Integer positionY, String note,
                       TableStatus status) {
        update(area, code, capacity, positionX, positionY, note);
        this.status = status;
    }

    public void update(Area area, String code, int capacity, Integer positionX, Integer positionY, String note) {
        this.area = area;
        this.code = code;
        this.capacity = capacity;
        this.positionX = positionX;
        this.positionY = positionY;
        this.note = note;
    }

    public void changeStatus(TableStatus status) {
        this.status = status;
    }

    public boolean isBookable() {
        return status == TableStatus.ACTIVE && deletedAt == null && area.isActive() && area.getDeletedAt() == null;
    }

    public void archive(LocalDateTime now) {
        changeStatus(TableStatus.INACTIVE);
        deletedAt = now;
    }
}
