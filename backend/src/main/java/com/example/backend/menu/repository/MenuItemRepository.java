package com.example.backend.menu.repository;

import com.example.backend.menu.entity.MenuItem;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;

public interface MenuItemRepository extends JpaRepository<MenuItem, Long> {

    @EntityGraph(attributePaths = "allergens")
    @Query("""
            select item from MenuItem item join item.category category
            where category.active = true and item.visible = true and item.deletedAt is null
              and (:categoryId is null or category.id = :categoryId)
              and (:namePattern is null or lower(item.nameVi) like :namePattern escape '!'
                   or lower(item.nameEn) like :namePattern escape '!')
              and (:minPrice is null or item.price >= :minPrice)
              and (:maxPrice is null or item.price <= :maxPrice)
              and (:vegetarian is null or item.vegetarian = :vegetarian)
            order by category.sortOrder, item.nameVi, item.id
            """)
    List<MenuItem> findPublicItems(
            @Param("categoryId") Long categoryId,
            @Param("namePattern") String namePattern,
            @Param("minPrice") BigDecimal minPrice,
            @Param("maxPrice") BigDecimal maxPrice,
            @Param("vegetarian") Boolean vegetarian);
}
