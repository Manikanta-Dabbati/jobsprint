package com.jobsprint.repository;

import com.jobsprint.entity.StatusHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StatusHistoryRepository extends JpaRepository<StatusHistory, Long> {
    List<StatusHistory> findByApplicationIdAndUserIdOrderByChangedAtAsc(Long applicationId, Long userId);
    List<StatusHistory> findByUserIdOrderByChangedAtAsc(Long userId);
}
