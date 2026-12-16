package com.example.backend.menu.repository;

import com.example.backend.menu.entity.MenuItem;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface MenuItemRepository extends JpaRepository<MenuItem, Long> {
    @Lock(LockModeType.PESSIMISTIC_READ)
    @Query("select item from MenuItem item where item.id in :ids and item.deletedAt is null order by item.id")
    List<MenuItem> findForBooking(Collection<Long> ids);

    @EntityGraph(attributePaths = "category")
    List<MenuItem> findByIdInAndDeletedAtIsNull(Collection<Long> ids);

    @EntityGraph(attributePaths = {"category", "allergens"})
    @Query("""
            select item from MenuItem item join item.category category
            where category.active = true and category.deletedAt is null and item.visible = true and item.deletedAt is null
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

    @EntityGraph(attributePaths = {"category", "allergens"})
    @Query("""
            select item from MenuItem item join item.category category
            where item.id = :id and category.active = true and category.deletedAt is null
              and item.visible = true and item.deletedAt is null
            """)
    Optional<MenuItem> findPublicItem(long id);

    @EntityGraph(attributePaths = {"category", "allergens"})
    List<MenuItem> findByDeletedAtIsNullOrderByCategorySortOrderAscNameViAscIdAsc();

    @EntityGraph(attributePaths = {"category", "allergens"})
    Optional<MenuItem> findByIdAndDeletedAtIsNull(long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select item from MenuItem item where item.id = :id and item.deletedAt is null")
    Optional<MenuItem> findForUpdate(long id);

    boolean existsByCategoryIdAndDeletedAtIsNull(long categoryId);

    boolean existsByCategoryId(long categoryId);

    @Query("""
            select count(item) > 0 from MenuItem item
            where item.category.id = :categoryId and lower(item.nameVi) = lower(:name)
              and (:id is null or item.id <> :id)
            """)
    boolean hasAnotherWithName(long categoryId, String name, Long id);
}
