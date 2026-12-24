package com.jobsprint.dto.profile;

import com.jobsprint.entity.enums.ThemePreference;
import com.jobsprint.entity.enums.WorkMode;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class ProfileDtos {
    private ProfileDtos() {}

    public record UserProfileResponse(
            Long id,
            String email,
            String fullName,
            boolean emailVerified,
            boolean hasAvatar,
            String avatarUrl,
            List<String> targetRoles,
            List<String> skills,
            List<String> preferredLocations,
            List<WorkMode> preferredWorkModes,
            BigDecimal expectedSalary,
            String expectedSalaryCurrency,
            String timeZone,
            Long version,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record UpdateProfileRequest(
            @NotBlank(message = "Full name is required")
            @Size(min = 2, max = 150)
            String fullName,

            List<@NotBlank @Size(max = 120) String> targetRoles,
            List<@NotBlank @Size(max = 100) String> skills,
            List<@NotBlank @Size(max = 120) String> preferredLocations,
            List<WorkMode> preferredWorkModes,

            @DecimalMin(value = "0.00", message = "Expected salary must be non-negative")
            @Digits(integer = 10, fraction = 2)
            BigDecimal expectedSalary,

            @Pattern(regexp = "^[A-Z]{3}$", message = "Currency must be a 3-letter ISO code (e.g. USD, EUR)")
            String expectedSalaryCurrency,

            @NotBlank(message = "Time zone is required")
            @Size(max = 64)
            String timeZone,

            Long version
    ) {}

    public record UserPreferencesResponse(
            ThemePreference theme,
            boolean emailRemindersEnabled,
            boolean inAppRemindersEnabled,
            int interviewReminderHoursBefore,
            int followUpReminderHoursBefore,
            boolean weeklyDigestEnabled,
            Instant updatedAt
    ) {}

    public record UpdatePreferencesRequest(
            @NotNull(message = "Theme preference is required")
            ThemePreference theme,

            boolean emailRemindersEnabled,
            boolean inAppRemindersEnabled,

            @Min(1) @Max(168)
            int interviewReminderHoursBefore,

            @Min(1) @Max(168)
            int followUpReminderHoursBefore,

            boolean weeklyDigestEnabled
    ) {}

    public record DeleteAccountRequest(
            @NotBlank(message = "Current password is required to confirm account deletion")
            String password,

            @NotBlank(message = "Please type DELETE to confirm")
            String confirmation
    ) {}
}
