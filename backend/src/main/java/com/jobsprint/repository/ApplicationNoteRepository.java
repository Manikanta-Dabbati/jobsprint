package com.jobsprint.repository;

import com.jobsprint.entity.ApplicationNote;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ApplicationNoteRepository extends JpaRepository<ApplicationNote, Long> {
    List<ApplicationNote> findByApplicationIdAndUserIdOrderByCreatedAtDesc(Long applicationId, Long userId);
    Optional<ApplicationNote> findByIdAndUserId(Long id, Long userId);
}
