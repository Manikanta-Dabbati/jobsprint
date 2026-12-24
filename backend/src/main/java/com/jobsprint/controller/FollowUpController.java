package com.jobsprint.controller;

import com.jobsprint.dto.followup.FollowUpDtos.*;
import com.jobsprint.security.SecurityUtils;
import com.jobsprint.service.FollowUpService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Follow-ups", description = "Schedule, track, reschedule, and complete application follow-ups")
public class FollowUpController {

    private final FollowUpService followUpService;

    public FollowUpController(FollowUpService followUpService) {
        this.followUpService = followUpService;
    }

    @PostMapping("/applications/{id}/follow-ups")
    @Operation(summary = "Create a follow-up linked to an application")
    public ResponseEntity<FollowUpResponse> create(
            @PathVariable Long id,
            @Valid @RequestBody CreateFollowUpRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(followUpService.create(SecurityUtils.requireCurrentUserId(), id, request));
    }

    @GetMapping("/follow-ups")
    @Operation(summary = "List follow-ups filtered by view (all, upcoming, due_today, overdue, completed)")
    public ResponseEntity<List<FollowUpResponse>> list(
            @RequestParam(defaultValue = "all") String view,
            @RequestParam(required = false) Long applicationId) {
        return ResponseEntity.ok(followUpService.list(SecurityUtils.requireCurrentUserId(), view, applicationId));
    }

    @PatchMapping("/follow-ups/{id}")
    @Operation(summary = "Update, reschedule, or complete a follow-up")
    public ResponseEntity<FollowUpResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateFollowUpRequest request) {
        return ResponseEntity.ok(followUpService.update(SecurityUtils.requireCurrentUserId(), id, request));
    }

    @DeleteMapping("/follow-ups/{id}")
    @Operation(summary = "Delete a follow-up")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        followUpService.delete(SecurityUtils.requireCurrentUserId(), id);
        return ResponseEntity.noContent().build();
    }
}
