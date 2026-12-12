package com.example.backend.iam.repository;

import com.example.backend.iam.domain.AccountStatus;
import com.example.backend.iam.domain.UserRole;
import com.example.backend.iam.entity.UserAccount;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface UserAccountRepository extends JpaRepository<UserAccount, Long> {

    Optional<UserAccount> findByEmail(String email);

    long countByRole(UserRole role);

    @Query("""
            select u from UserAccount u
            where (:role is null or u.role = :role) and (:status is null or u.status = :status)
            order by u.id
            """)
    List<UserAccount> listUsers(UserRole role, AccountStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<UserAccount> findByRoleAndStatusOrderById(UserRole role, AccountStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from UserAccount u where u.id = :id")
    Optional<UserAccount> findForUpdate(long id);
}
