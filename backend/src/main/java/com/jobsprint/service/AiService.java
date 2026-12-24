package com.jobsprint.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.jobsprint.config.AppProperties;
import com.jobsprint.dto.ai.AiDtos.*;
import com.jobsprint.exception.ApiException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Arrays;
import java.util.List;
import java.util.Map;

@Service
public class AiService {

    private static final String AI_DISCLAIMER =
            "AI-generated suggestion. Review carefully before using in applications or communications.";

    private final AppProperties properties;
    private final RestClient restClient;

    public AiService(AppProperties properties) {
        this.properties = properties;
        this.restClient = RestClient.create();
    }

    public AiStatusResponse getStatus() {
        boolean enabled = properties.getAi().isEnabled();
        boolean configured = enabled
                && properties.getAi().getApiKey() != null && !properties.getAi().getApiKey().isBlank()
                && properties.getAi().getApiUrl() != null && !properties.getAi().getApiUrl().isBlank();
        String notice = !enabled
                ? "AI assistant is disabled by feature flag (JOBSPRINT_AI_ENABLED=false)."
                : configured
                    ? "AI assistant is enabled. Explicit consent is required before sending text to the configured external provider."
                    : "AI assistant feature flag is enabled, but no server-side API key is configured.";
        return new AiStatusResponse(enabled, configured, properties.getAi().getProvider(), notice);
    }

    public AiTextResponse summarizeJobDescription(JobDescriptionRequest req) {
        String content = invokeProvider(
                "You summarize job descriptions concisely into role focus, key responsibilities, and must-have qualifications.",
                "Summarize this job description:\n\n" + req.jobDescription()
        );
        return new AiTextResponse(true, AI_DISCLAIMER, content, List.of());
    }

    public AiTextResponse extractSkills(JobDescriptionRequest req) {
        String content = invokeProvider(
                "Extract required technical and soft skills from the job description. Return one skill per line without numbering.",
                req.jobDescription()
        );
        List<String> items = Arrays.stream(content.split("\\R"))
                .map(s -> s.replaceFirst("^[-*•\\d.\\s]+", "").trim())
                .filter(s -> !s.isBlank())
                .distinct()
                .toList();
        return new AiTextResponse(true, AI_DISCLAIMER, content, items);
    }

    public AiTextResponse matchResume(ResumeMatchRequest req) {
        String content = invokeProvider(
                "Compare the candidate resume against the job description. List matching strengths, gaps, and specific suggestions.",
                "JOB DESCRIPTION:\n" + req.jobDescription() + "\n\nRESUME:\n" + req.resumeText()
        );
        return new AiTextResponse(true, AI_DISCLAIMER, content, List.of());
    }

    public AiTextResponse generateInterviewQuestions(JobDescriptionRequest req) {
        String content = invokeProvider(
                "Generate 8 realistic technical and behavioral interview preparation questions tailored to this job description. One per line.",
                req.jobDescription()
        );
        List<String> items = Arrays.stream(content.split("\\R"))
                .map(s -> s.replaceFirst("^[-*•\\d.\\s]+", "").trim())
                .filter(s -> !s.isBlank())
                .toList();
        return new AiTextResponse(true, AI_DISCLAIMER, content, items);
    }

    public AiTextResponse draftFollowUpEmail(FollowUpDraftRequest req) {
        String prompt = "Draft a polite, concise follow-up email for a " + req.jobTitle()
                + " application at " + req.companyName() + "."
                + (req.context() != null && !req.context().isBlank() ? "\nAdditional context: " + req.context() : "");
        String content = invokeProvider(
                "You write clear, professional job-search follow-up emails without exaggerated claims.",
                prompt
        );
        return new AiTextResponse(true, AI_DISCLAIMER, content, List.of());
    }

    private String invokeProvider(String systemPrompt, String userPrompt) {
        AppProperties.Ai ai = properties.getAi();
        if (!ai.isEnabled()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AI_DISABLED",
                    "AI features are disabled on this server.");
        }
        if (ai.getApiKey() == null || ai.getApiKey().isBlank() || ai.getApiUrl() == null || ai.getApiUrl().isBlank()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AI_NOT_CONFIGURED",
                    "AI provider credentials are not configured on the server.");
        }

        Map<String, Object> payload = Map.of(
                "model", ai.getModel(),
                "messages", List.of(
                        Map.of("role", "system", "content", systemPrompt),
                        Map.of("role", "user", "content", userPrompt)
                ),
                "temperature", 0.3
        );

        try {
            JsonNode response = restClient.post()
                    .uri(ai.getApiUrl())
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + ai.getApiKey())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(JsonNode.class);

            if (response == null || !response.has("choices") || response.get("choices").isEmpty()) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_EMPTY_RESPONSE",
                        "AI provider returned an empty response.");
            }
            return response.get("choices").get(0).path("message").path("content").asText("");
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_PROVIDER_ERROR",
                    "Unable to reach configured AI provider.");
        }
    }
}
