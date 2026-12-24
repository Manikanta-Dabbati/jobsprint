package com.jobsprint.controller;

import com.jobsprint.dto.interview.InterviewDtos.InterviewRequest;
import com.jobsprint.dto.interview.InterviewDtos.InterviewResponse;
import com.jobsprint.entity.enums.InterviewStatus;
import com.jobsprint.security.SecurityUtils;
import com.jobsprint.service.InterviewService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Interviews", description = "Schedule and manage interview rounds and preparation checklists")
public class InterviewController {

    private final InterviewService interviewService;

    public InterviewController(InterviewService interviewService) {
        this.interviewService = interviewService;
    }

    @PostMapping("/applications/{id}/interviews")
    @Operation(summary = "Schedule an interview round for an application")
    public ResponseEntity<InterviewResponse> create(
            @PathVariable Long id,
            @Valid @RequestBody InterviewRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(interviewService.create(SecurityUtils.requireCurrentUserId(), id, request));
    }

    @GetMapping("/interviews")
    @Operation(summary = "List interviews with optional application, status, and UTC date-range filters")
    public ResponseEntity<List<InterviewResponse>> list(
            @RequestParam(required = false) Long applicationId,
            @RequestParam(required = false) InterviewStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {
        return ResponseEntity.ok(interviewService.list(
                SecurityUtils.requireCurrentUserId(), applicationId, status, from, to));
    }

    @GetMapping("/interviews/{id}")
    @Operation(summary = "Get interview details")
    public ResponseEntity<InterviewResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(interviewService.getById(SecurityUtils.requireCurrentUserId(), id));
    }

    @PutMapping("/interviews/{id}")
    @Operation(summary = "Update, reschedule, cancel, or record outcome for an interview")
    public ResponseEntity<InterviewResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody InterviewRequest request) {
        return ResponseEntity.ok(interviewService.update(SecurityUtils.requireCurrentUserId(), id, request));
    }

    @DeleteMapping("/interviews/{id}")
    @Operation(summary = "Delete an interview")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        interviewService.delete(SecurityUtils.requireCurrentUserId(), id);
        return ResponseEntity.noContent().build();
    }
}
