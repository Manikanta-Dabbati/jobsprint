package com.jobsprint.dto.interview;

import com.jobsprint.entity.enums.InterviewMode;
import com.jobsprint.entity.enums.InterviewStatus;
import com.jobsprint.entity.enums.InterviewType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.Instant;
import java.util.List;

public final class InterviewDtos {
    private InterviewDtos() {}

    public record ChecklistItemRequest(
            @NotBlank(message = "Checklist item label is required")
            @Size(max = 255)
            String label,
            boolean completed
    ) {}

    public record ChecklistItemResponse(
            Long id,
            String label,
            boolean completed,
            int sortOrder
    ) {}

    public record InterviewRequest(
            @NotBlank(message = "Round name is required")
            @Size(max = 150)
            String roundName,

            @Min(1) @Max(50)
            Integer roundNumber,

            InterviewType interviewType,

            @NotNull(message = "Scheduled date and time is required")
            Instant scheduledAt,

            @NotBlank(message = "Time zone is required")
            @Size(max = 64)
            String timeZone,

            InterviewMode mode,

            @Size(max = 500)
            String meetingUrlOrLocation,

            @Size(max = 160)
            String interviewerName,

            @Size(max = 10000)
            String preparationNotes,

            @Size(max = 10000)
            String outcome,

            InterviewStatus status,

            @Valid
            List<ChecklistItemRequest> checklistItems,

            Long version
    ) {}

    public record InterviewResponse(
            Long id,
            Long applicationId,
            String companyName,
            String jobTitle,
            String roundName,
            int roundNumber,
            InterviewType interviewType,
            Instant scheduledAt,
            String timeZone,
            InterviewMode mode,
            String meetingUrlOrLocation,
            String interviewerName,
            String preparationNotes,
            String outcome,
            InterviewStatus status,
            List<ChecklistItemResponse> checklistItems,
            Long version,
            Instant createdAt,
            Instant updatedAt
    ) {}
}
