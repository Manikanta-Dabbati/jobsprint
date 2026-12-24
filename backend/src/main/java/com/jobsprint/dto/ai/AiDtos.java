package com.jobsprint.dto.ai;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class AiDtos {
    private AiDtos() {}

    public record AiStatusResponse(
            boolean enabled,
            boolean configured,
            String provider,
            String notice
    ) {}

    public record JobDescriptionRequest(
            @NotBlank(message = "Job description is required")
            @Size(max = 20000)
            String jobDescription,

            @AssertTrue(message = "Explicit consent is required before sending text to an external AI provider")
            boolean consentGranted
    ) {}

    public record ResumeMatchRequest(
            @NotBlank(message = "Job description is required")
            @Size(max = 20000)
            String jobDescription,

            @NotBlank(message = "Resume text is required")
            @Size(max = 20000)
            String resumeText,

            @AssertTrue(message = "Explicit consent is required before sending personal resume data to an external AI provider")
            boolean consentGranted
    ) {}

    public record FollowUpDraftRequest(
            @NotBlank @Size(max = 160) String companyName,
            @NotBlank @Size(max = 160) String jobTitle,
            @Size(max = 2000) String context,
            @AssertTrue(message = "Explicit consent is required before sending data to an external AI provider")
            boolean consentGranted
    ) {}

    public record AiTextResponse(
            boolean aiGenerated,
            String disclaimer,
            String content,
            List<String> items
    ) {}
}
