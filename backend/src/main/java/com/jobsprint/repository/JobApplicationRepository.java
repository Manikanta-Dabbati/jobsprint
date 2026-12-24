package com.jobsprint.repository;

import com.jobsprint.entity.JobApplication;
import com.jobsprint.entity.enums.ApplicationStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface JobApplicationRepository extends JpaRepository<JobApplication, Long>, JpaSpecificationExecutor<JobApplication> {

    Optional<JobApplication> findByIdAndUserId(Long id, Long userId);

    List<JobApplication> findByUserIdOrderByUpdatedAtDesc(Long userId, Pageable pageable);

    List<JobApplication> findByUserId(Long userId);

    @Query("""
            SELECT a FROM JobApplication a
            WHERE a.user.id = :userId
              AND LOWER(TRIM(a.companyName)) = LOWER(TRIM(:companyName))
              AND LOWER(TRIM(a.jobTitle)) = LOWER(TRIM(:jobTitle))
              AND (:excludeId IS NULL OR a.id <> :excludeId)
            """)
    List<JobApplication> findPotentialDuplicates(
            @Param("userId") Long userId,
            @Param("companyName") String companyName,
            @Param("jobTitle") String jobTitle,
            @Param("excludeId") Long excludeId
    );

    long countByUserId(Long userId);

    long countByUserIdAndStatus(Long userId, ApplicationStatus status);

    @Query("""
            SELECT a FROM JobApplication a
            WHERE a.user.id = :userId
              AND (:fromDate IS NULL OR COALESCE(a.dateApplied, a.dateSaved) >= :fromDate)
              AND (:toDate IS NULL OR COALESCE(a.dateApplied, a.dateSaved) <= :toDate)
              AND (:source IS NULL OR LOWER(a.applicationSource) = LOWER(:source))
            """)
    List<JobApplication> findForAnalytics(
            @Param("userId") Long userId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            @Param("source") String source
    );
}
