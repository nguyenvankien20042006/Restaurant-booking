package com.example.backend.menu.entity;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "menu_items", uniqueConstraints = @UniqueConstraint(columnNames = {"category_id", "name_vi"}))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MenuItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private MenuCategory category;

    @Column(nullable = false)
    private String nameVi;

    private String nameEn;

    @Column(length = 400)
    private String description;

    @Column(length = 400)
    private String descriptionEn;

    @Column(length = 255)
    private String tags;

    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal price;

    @Column(length = 500)
    private String imageUrl;

    @Column(nullable = false)
    private int spicyLevel;

    @Column(nullable = false)
    private int servingSize;

    @Column(nullable = false)
    private boolean vegetarian;

    @Column(nullable = false)
    private boolean allergensDeclared;

    @ElementCollection
    @CollectionTable(name = "menu_item_allergens", joinColumns = @JoinColumn(name = "menu_item_id"))
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "allergen", nullable = false, length = 24)
    private Set<MenuAllergen> allergens = new HashSet<>();

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 16)
    private MenuAvailability availability;

    @Column(nullable = false)
    private boolean visible;

    private LocalDateTime deletedAt;

    public MenuItem(MenuCategory category) {
        this.category = category;
        this.servingSize = 1;
        this.availability = MenuAvailability.AVAILABLE;
        this.visible = true;
    }

    public void updateDetails(MenuCategory category, String nameVi, String nameEn, BigDecimal price,
                              String imageUrl, int spicyLevel, int servingSize, boolean vegetarian) {
        this.category = category;
        this.nameVi = nameVi;
        this.nameEn = nameEn;
        this.price = price;
        this.imageUrl = imageUrl;
        this.spicyLevel = spicyLevel;
        this.servingSize = servingSize;
        this.vegetarian = vegetarian;
    }

    public void updateMenuCopy(String description, String descriptionEn, String tags) {
        if (description != null) this.description = description.strip();
        if (descriptionEn != null) this.descriptionEn = descriptionEn.strip();
        if (tags != null) this.tags = tags.strip();
    }

    public void declareAllergens(boolean declared, Set<MenuAllergen> values) {
        this.allergensDeclared = declared;
        this.allergens.clear();
        this.allergens.addAll(values);
    }

    public void updateAvailability(MenuAvailability availability) {
        this.availability = availability;
    }

    public void updateVisibility(boolean visible) {
        this.visible = visible;
    }

    public void archive(LocalDateTime deletedAt) {
        this.deletedAt = deletedAt;
        this.visible = false;
    }

    public boolean isOrderable() {
        return isPublished() && availability == MenuAvailability.AVAILABLE;
    }

    public boolean isPublished() {
        return category.isActive() && category.getDeletedAt() == null && visible && deletedAt == null;
    }
}
