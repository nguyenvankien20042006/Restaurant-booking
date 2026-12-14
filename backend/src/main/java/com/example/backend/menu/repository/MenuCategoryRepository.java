package com.example.backend.menu.repository;

import com.example.backend.menu.entity.MenuCategory;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface MenuCategoryRepository extends JpaRepository<MenuCategory, Long> {

    List<MenuCategory> findByActiveTrueAndDeletedAtIsNullOrderBySortOrderAscIdAsc();

    List<MenuCategory> findByDeletedAtIsNullOrderBySortOrderAscIdAsc();

    Optional<MenuCategory> findByIdAndDeletedAtIsNull(long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select category from MenuCategory category where category.id = :id and category.deletedAt is null")
    Optional<MenuCategory> findForUpdate(long id);

    @Query("""
            select count(category) > 0 from MenuCategory category
            where lower(category.name) = lower(:name) and (:id is null or category.id <> :id)
            """)
    boolean hasAnotherWithName(String name, Long id);
}
