package com.jobsprint.repository;

import com.jobsprint.entity.Interview;
import com.jobsprint.entity.enums.InterviewStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface InterviewRepository extends JpaRepository<Interview, Long> {

    Optional<Interview> findByIdAndUserId(Long id, Long userId);

    List<Interview> findByUserIdOrderByScheduledAtAsc(Long userId);

    List<Interview> findByApplicationIdAndUserIdOrderByRoundNumberAscScheduledAtAsc(Long applicationId, Long userId);

    @Query("""
            SELECT i FROM Interview i
            JOIN FETCH i.application a
            WHERE i.user.id = :userId
              AND (:applicationId IS NULL OR a.id = :applicationId)
              AND (:status IS NULL OR i.status = :status)
              AND (:from IS NULL OR i.scheduledAt >= :from)
              AND (:to IS NULL OR i.scheduledAt <= :to)
            ORDER BY i.scheduledAt ASC
            """)
    List<Interview> findFiltered(
            @Param("userId") Long userId,
            @Param("applicationId") Long applicationId,
            @Param("status") InterviewStatus status,
            @Param("from") Instant from,
            @Param("to") Instant to
    );

    @Query("""
            SELECT i FROM Interview i
            JOIN FETCH i.application a
            WHERE i.user.id = :userId
              AND i.status IN :statuses
              AND i.scheduledAt >= :now
            ORDER BY i.scheduledAt ASC
            """)
    List<Interview> findUpcoming(
            @Param("userId") Long userId,
            @Param("statuses") List<InterviewStatus> statuses,
            @Param("now") Instant now,
            Pageable pageable
    );

    @Query("""
            SELECT COUNT(i) FROM Interview i
            WHERE i.user.id = :userId
              AND i.status IN :statuses
              AND i.scheduledAt >= :now
            """)
    long countUpcoming(
            @Param("userId") Long userId,
            @Param("statuses") List<InterviewStatus> statuses,
            @Param("now") Instant now
    );

    @Query("""
            SELECT i FROM Interview i
            JOIN FETCH i.application a
            JOIN FETCH i.user u
            WHERE i.status IN :statuses
              AND i.scheduledAt >= :from
              AND i.scheduledAt <= :to
            """)
    List<Interview> findDueForReminder(
            @Param("statuses") List<InterviewStatus> statuses,
            @Param("from") Instant from,
            @Param("to") Instant to
    );
}
