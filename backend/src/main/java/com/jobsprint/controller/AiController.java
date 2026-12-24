package com.jobsprint.controller;

import com.jobsprint.dto.ai.AiDtos.*;
import com.jobsprint.service.AiService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/ai")
@Tag(name = "AI Assistant (Optional)", description = "Feature-flagged AI helper requiring explicit user consent and server-side API credentials")
public class AiController {

    private final AiService aiService;

    public AiController(AiService aiService) {
        this.aiService = aiService;
    }

    @GetMapping("/status")
    @Operation(summary = "Check whether the optional AI module is enabled and configured")
    public ResponseEntity<AiStatusResponse> status() {
        return ResponseEntity.ok(aiService.getStatus());
    }

    @PostMapping("/summarize-jd")
    @Operation(summary = "Summarize a job description using the configured AI provider")
    public ResponseEntity<AiTextResponse> summarizeJd(@Valid @RequestBody JobDescriptionRequest request) {
        return ResponseEntity.ok(aiService.summarizeJobDescription(request));
    }

    @PostMapping("/extract-skills")
    @Operation(summary = "Extract required skills from a job description")
    public ResponseEntity<AiTextResponse> extractSkills(@Valid @RequestBody JobDescriptionRequest request) {
        return ResponseEntity.ok(aiService.extractSkills(request));
    }

    @PostMapping("/match-resume")
    @Operation(summary = "Compare a resume against a job description (requires explicit consent)")
    public ResponseEntity<AiTextResponse> matchResume(@Valid @RequestBody ResumeMatchRequest request) {
        return ResponseEntity.ok(aiService.matchResume(request));
    }

    @PostMapping("/interview-questions")
    @Operation(summary = "Generate interview preparation questions from a job description")
    public ResponseEntity<AiTextResponse> interviewQuestions(@Valid @RequestBody JobDescriptionRequest request) {
        return ResponseEntity.ok(aiService.generateInterviewQuestions(request));
    }

    @PostMapping("/draft-follow-up")
    @Operation(summary = "Draft a follow-up email for an application")
    public ResponseEntity<AiTextResponse> draftFollowUp(@Valid @RequestBody FollowUpDraftRequest request) {
        return ResponseEntity.ok(aiService.draftFollowUpEmail(request));
    }
}
