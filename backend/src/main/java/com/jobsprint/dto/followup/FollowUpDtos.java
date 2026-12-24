package com.jobsprint.dto.followup;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class FollowUpDtos {
    private FollowUpDtos() {}

    public record CreateFollowUpRequest(
            @NotNull(message = "Due date and time is required")
            Instant dueAt,

            @Size(max = 5000)
            String notes
    ) {}

    public record UpdateFollowUpRequest(
            Instant dueAt,

            @Size(max = 5000)
            String notes,

            Boolean completed,

            Long version
    ) {}

    public record FollowUpResponse(
            Long id,
            Long applicationId,
            String companyName,
            String jobTitle,
            Instant dueAt,
            String notes,
            boolean completed,
            Instant completedAt,
            boolean overdue,
            Long version,
            Instant createdAt,
            Instant updatedAt
    ) {}
}
