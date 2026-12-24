package com.jobsprint.repository;

import com.jobsprint.entity.FollowUp;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface FollowUpRepository extends JpaRepository<FollowUp, Long> {

    Optional<FollowUp> findByIdAndUserId(Long id, Long userId);

    @Query("""
            SELECT f FROM FollowUp f
            JOIN FETCH f.application a
            WHERE f.user.id = :userId
              AND (:applicationId IS NULL OR a.id = :applicationId)
            ORDER BY f.completed ASC, f.dueAt ASC
            """)
    List<FollowUp> findByUserWithApplication(@Param("userId") Long userId, @Param("applicationId") Long applicationId);

    long countByUserIdAndCompletedFalse(Long userId);

    long countByUserIdAndCompletedFalseAndDueAtBefore(Long userId, Instant cutoff);

    @Query("""
            SELECT f FROM FollowUp f
            JOIN FETCH f.application a
            JOIN FETCH f.user u
            WHERE f.completed = false
              AND f.dueAt <= :cutoff
            """)
    List<FollowUp> findPendingDueBefore(@Param("cutoff") Instant cutoff);
}
