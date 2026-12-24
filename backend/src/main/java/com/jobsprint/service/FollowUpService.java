package com.jobsprint.service;

import com.jobsprint.dto.followup.FollowUpDtos.*;
import com.jobsprint.entity.FollowUp;
import com.jobsprint.entity.JobApplication;
import com.jobsprint.entity.User;
import com.jobsprint.exception.ConflictException;
import com.jobsprint.exception.ResourceNotFoundException;
import com.jobsprint.repository.FollowUpRepository;
import com.jobsprint.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

@Service
public class FollowUpService {

    private final FollowUpRepository followUpRepository;
    private final ApplicationService applicationService;
    private final UserRepository userRepository;

    public FollowUpService(
            FollowUpRepository followUpRepository,
            ApplicationService applicationService,
            UserRepository userRepository) {
        this.followUpRepository = followUpRepository;
        this.applicationService = applicationService;
        this.userRepository = userRepository;
    }

    @Transactional
    public FollowUpResponse create(Long userId, Long applicationId, CreateFollowUpRequest req) {
        JobApplication app = applicationService.requireOwnedApplication(userId, applicationId);
        FollowUp followUp = new FollowUp();
        followUp.setApplication(app);
        followUp.setUser(app.getUser());
        followUp.setDueAt(req.dueAt());
        followUp.setNotes(req.notes() != null && !req.notes().isBlank() ? req.notes().trim() : null);
        followUp.setCompleted(false);
        followUp = followUpRepository.save(followUp);
        return toResponse(followUp, Instant.now());
    }

    @Transactional(readOnly = true)
    public List<FollowUpResponse> list(Long userId, String view, Long applicationId) {
        if (applicationId != null) {
            applicationService.requireOwnedApplication(userId, applicationId);
        }
        ZoneId userZone = userRepository.findById(userId)
                .map(User::getTimeZone)
                .map(tz -> {
                    try { return ZoneId.of(tz); } catch (Exception e) { return ZoneId.of("UTC"); }
                })
                .orElse(ZoneId.of("UTC"));

        Instant now = Instant.now();
        LocalDate today = LocalDate.now(userZone);
        Instant startOfToday = today.atStartOfDay(userZone).toInstant();
        Instant endOfToday = today.plusDays(1).atStartOfDay(userZone).toInstant();

        String normalizedView = view == null ? "all" : view.trim().toLowerCase();

        return followUpRepository.findByUserWithApplication(userId, applicationId)
                .stream()
                .filter(f -> switch (normalizedView) {
                    case "completed" -> f.isCompleted();
                    case "overdue" -> !f.isCompleted() && f.getDueAt().isBefore(now);
                    case "due_today" -> !f.isCompleted()
                            && !f.getDueAt().isBefore(startOfToday)
                            && f.getDueAt().isBefore(endOfToday);
                    case "upcoming" -> !f.isCompleted() && !f.getDueAt().isBefore(now);
                    default -> true;
                })
                .map(f -> toResponse(f, now))
                .toList();
    }

    @Transactional
    public FollowUpResponse update(Long userId, Long followUpId, UpdateFollowUpRequest req) {
        FollowUp followUp = followUpRepository.findByIdAndUserId(followUpId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Follow-up not found."));

        if (req.version() != null && !req.version().equals(followUp.getVersion())) {
            throw new ConflictException("CONCURRENT_MODIFICATION",
                    "This follow-up was modified elsewhere. Please reload and try again.");
        }

        if (req.dueAt() != null) {
            followUp.setDueAt(req.dueAt());
        }
        if (req.notes() != null) {
            followUp.setNotes(req.notes().isBlank() ? null : req.notes().trim());
        }
        if (req.completed() != null) {
            boolean nextCompleted = req.completed();
            if (nextCompleted && !followUp.isCompleted()) {
                followUp.setCompleted(true);
                followUp.setCompletedAt(Instant.now());
            } else if (!nextCompleted && followUp.isCompleted()) {
                followUp.setCompleted(false);
                followUp.setCompletedAt(null);
            }
        }

        followUp = followUpRepository.save(followUp);
        return toResponse(followUp, Instant.now());
    }

    @Transactional
    public void delete(Long userId, Long followUpId) {
        FollowUp followUp = followUpRepository.findByIdAndUserId(followUpId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Follow-up not found."));
        followUpRepository.delete(followUp);
    }

    public FollowUpResponse toResponse(FollowUp f, Instant now) {
        boolean overdue = !f.isCompleted() && f.getDueAt().isBefore(now);
        return new FollowUpResponse(
                f.getId(),
                f.getApplication().getId(),
                f.getApplication().getCompanyName(),
                f.getApplication().getJobTitle(),
                f.getDueAt(),
                f.getNotes(),
                f.isCompleted(),
                f.getCompletedAt(),
                overdue,
                f.getVersion(),
                f.getCreatedAt(),
                f.getUpdatedAt()
        );
    }
}
