package com.jobsprint.dto.application;

import com.jobsprint.entity.enums.ApplicationStatus;
import com.jobsprint.entity.enums.EmploymentType;
import com.jobsprint.entity.enums.PayPeriod;
import com.jobsprint.entity.enums.Priority;
import com.jobsprint.entity.enums.WorkMode;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class ApplicationDtos {
    private ApplicationDtos() {}

    public record ApplicationRequest(
            @NotBlank(message = "Company name is required")
            @Size(max = 160)
            String companyName,

            @NotBlank(message = "Job title is required")
            @Size(max = 160)
            String jobTitle,

            @Size(max = 160)
            String jobLocation,

            WorkMode workMode,
            EmploymentType employmentType,

            @Size(max = 80)
            String experienceRequired,

            @DecimalMin(value = "0.00", message = "Minimum salary must be non-negative")
            @Digits(integer = 10, fraction = 2)
            BigDecimal salaryMin,

            @DecimalMin(value = "0.00", message = "Maximum salary must be non-negative")
            @Digits(integer = 10, fraction = 2)
            BigDecimal salaryMax,

            @Pattern(regexp = "^[A-Z]{3}$", message = "Currency must be a 3-letter ISO code")
            String salaryCurrency,

            PayPeriod payPeriod,

            @Size(max = 100)
            String applicationSource,

            @Size(max = 1000)
            String jobPostingUrl,

            LocalDate dateSaved,
            LocalDate dateApplied,

            ApplicationStatus status,
            Priority priority,

            @Size(max = 20000)
            String jobDescription,

            List<@NotBlank @Size(max = 100) String> requiredSkills,

            Long version
    ) {}

    public record StatusUpdateRequest(
            @NotNull(message = "Status is required")
            ApplicationStatus status,

            @Size(max = 500)
            String note,

            LocalDate dateApplied
    ) {}

    public record ApplicationResponse(
            Long id,
            String companyName,
            String jobTitle,
            String jobLocation,
            WorkMode workMode,
            EmploymentType employmentType,
            String experienceRequired,
            BigDecimal salaryMin,
            BigDecimal salaryMax,
            String salaryCurrency,
            PayPeriod payPeriod,
            String applicationSource,
            String jobPostingUrl,
            LocalDate dateSaved,
            LocalDate dateApplied,
            ApplicationStatus status,
            Priority priority,
            String jobDescription,
            List<String> requiredSkills,
            Long version,
            Instant createdAt,
            Instant updatedAt,
            boolean potentialDuplicate
    ) {}

    public record DuplicateCheckResponse(
            boolean hasPotentialDuplicate,
            List<DuplicateMatch> matches
    ) {}

    public record DuplicateMatch(
            Long id,
            String companyName,
            String jobTitle,
            ApplicationStatus status,
            LocalDate dateSaved
    ) {}

    public record StatusHistoryResponse(
            Long id,
            Long applicationId,
            ApplicationStatus fromStatus,
            ApplicationStatus toStatus,
            String note,
            Instant changedAt
    ) {}

    public record NoteRequest(
            @Size(max = 160)
            String title,

            @NotBlank(message = "Note content is required")
            @Size(max = 10000)
            String content
    ) {}

    public record NoteResponse(
            Long id,
            Long applicationId,
            String title,
            String content,
            Instant createdAt,
            Instant updatedAt
    ) {}
}
