package com.jobsprint.service;

import com.jobsprint.dto.interview.InterviewDtos.*;
import com.jobsprint.entity.Interview;
import com.jobsprint.entity.InterviewChecklistItem;
import com.jobsprint.entity.JobApplication;
import com.jobsprint.entity.enums.InterviewMode;
import com.jobsprint.entity.enums.InterviewStatus;
import com.jobsprint.entity.enums.InterviewType;
import com.jobsprint.exception.BadRequestException;
import com.jobsprint.exception.ConflictException;
import com.jobsprint.exception.ResourceNotFoundException;
import com.jobsprint.repository.InterviewRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.ZoneId;
import java.util.List;

@Service
public class InterviewService {

    private final InterviewRepository interviewRepository;
    private final ApplicationService applicationService;

    public InterviewService(InterviewRepository interviewRepository, ApplicationService applicationService) {
        this.interviewRepository = interviewRepository;
        this.applicationService = applicationService;
    }

    @Transactional
    public InterviewResponse create(Long userId, Long applicationId, InterviewRequest req) {
        JobApplication app = applicationService.requireOwnedApplication(userId, applicationId);
        String validTz = validateTimeZone(req.timeZone());

        Interview interview = new Interview();
        interview.setApplication(app);
        interview.setUser(app.getUser());
        applyFields(interview, req, validTz, true);

        // Deliberately do NOT mutate app.status when scheduling or editing an interview
        interview = interviewRepository.save(interview);
        return toResponse(interview);
    }

    @Transactional(readOnly = true)
    public List<InterviewResponse> list(Long userId, Long applicationId, InterviewStatus status, Instant from, Instant to) {
        if (applicationId != null) {
            applicationService.requireOwnedApplication(userId, applicationId);
        }
        return interviewRepository.findFiltered(userId, applicationId, status, from, to)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public InterviewResponse getById(Long userId, Long interviewId) {
        Interview interview = interviewRepository.findByIdAndUserId(interviewId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));
        return toResponse(interview);
    }

    @Transactional
    public InterviewResponse update(Long userId, Long interviewId, InterviewRequest req) {
        Interview interview = interviewRepository.findByIdAndUserId(interviewId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));

        if (req.version() != null && !req.version().equals(interview.getVersion())) {
            throw new ConflictException("CONCURRENT_MODIFICATION",
                    "This interview was modified elsewhere. Please reload and try again.");
        }

        String validTz = validateTimeZone(req.timeZone());
        applyFields(interview, req, validTz, false);
        interview = interviewRepository.save(interview);
        return toResponse(interview);
    }

    @Transactional
    public void delete(Long userId, Long interviewId) {
        Interview interview = interviewRepository.findByIdAndUserId(interviewId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));
        interviewRepository.delete(interview);
    }

    public InterviewResponse toResponse(Interview i) {
        List<ChecklistItemResponse> items = i.getChecklistItems().stream()
                .map(c -> new ChecklistItemResponse(c.getId(), c.getLabel(), c.isCompleted(), c.getSortOrder()))
                .toList();
        return new InterviewResponse(
                i.getId(),
                i.getApplication().getId(),
                i.getApplication().getCompanyName(),
                i.getApplication().getJobTitle(),
                i.getRoundName(),
                i.getRoundNumber(),
                i.getInterviewType(),
                i.getScheduledAt(),
                i.getTimeZone(),
                i.getMode(),
                i.getMeetingUrlOrLocation(),
                i.getInterviewerName(),
                i.getPreparationNotes(),
                i.getOutcome(),
                i.getStatus(),
                items,
                i.getVersion(),
                i.getCreatedAt(),
                i.getUpdatedAt()
        );
    }

    private void applyFields(Interview interview, InterviewRequest req, String validTz, boolean isCreate) {
        interview.setRoundName(req.roundName().trim());
        interview.setRoundNumber(req.roundNumber() != null ? req.roundNumber() : (isCreate ? 1 : interview.getRoundNumber()));
        interview.setInterviewType(req.interviewType() != null ? req.interviewType() : InterviewType.TECHNICAL);
        interview.setScheduledAt(req.scheduledAt());
        interview.setTimeZone(validTz);
        interview.setMode(req.mode() != null ? req.mode() : InterviewMode.ONLINE);

        String location = req.meetingUrlOrLocation() != null ? req.meetingUrlOrLocation().trim() : null;
        if (location != null) {
            String normalizedLoc = location.replaceAll("[\\p{Cntrl}\\s]+", "").toLowerCase(java.util.Locale.ROOT);
            if (normalizedLoc.startsWith("javascript:")
                    || normalizedLoc.startsWith("data:")
                    || normalizedLoc.startsWith("vbscript:")) {
                throw new BadRequestException("INVALID_LOCATION", "Meeting URL or location contains a disallowed scheme.");
            }
        }
        interview.setMeetingUrlOrLocation(location != null && !location.isBlank() ? location : null);
        interview.setInterviewerName(trimOrNull(req.interviewerName()));
        interview.setPreparationNotes(trimOrNull(req.preparationNotes()));
        interview.setOutcome(trimOrNull(req.outcome()));
        interview.setStatus(req.status() != null ? req.status() : (isCreate ? InterviewStatus.SCHEDULED : interview.getStatus()));

        if (req.checklistItems() != null) {
            interview.getChecklistItems().clear();
            int order = 0;
            for (ChecklistItemRequest item : req.checklistItems()) {
                if (item.label() != null && !item.label().isBlank()) {
                    interview.getChecklistItems().add(
                            new InterviewChecklistItem(interview, item.label().trim(), item.completed(), order++));
                }
            }
        }
    }

    private String validateTimeZone(String tz) {
        try {
            return ZoneId.of(tz.trim()).getId();
        } catch (Exception ex) {
            throw new BadRequestException("INVALID_TIME_ZONE", "Invalid IANA time zone: " + tz);
        }
    }

    private String trimOrNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}
