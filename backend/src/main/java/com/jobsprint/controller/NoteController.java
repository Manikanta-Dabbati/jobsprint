package com.jobsprint.controller;

import com.jobsprint.dto.application.ApplicationDtos.NoteRequest;
import com.jobsprint.dto.application.ApplicationDtos.NoteResponse;
import com.jobsprint.security.SecurityUtils;
import com.jobsprint.service.ApplicationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Notes", description = "Manage notes attached to job applications")
public class NoteController {

    private final ApplicationService applicationService;

    public NoteController(ApplicationService applicationService) {
        this.applicationService = applicationService;
    }

    @PostMapping("/applications/{id}/notes")
    @Operation(summary = "Create a note on an application")
    public ResponseEntity<NoteResponse> create(
            @PathVariable Long id,
            @Valid @RequestBody NoteRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(applicationService.createNote(SecurityUtils.requireCurrentUserId(), id, request));
    }

    @GetMapping("/applications/{id}/notes")
    @Operation(summary = "List notes for an application")
    public ResponseEntity<List<NoteResponse>> list(@PathVariable Long id) {
        return ResponseEntity.ok(applicationService.listNotes(SecurityUtils.requireCurrentUserId(), id));
    }

    @PutMapping("/notes/{id}")
    @Operation(summary = "Update a note")
    public ResponseEntity<NoteResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody NoteRequest request) {
        return ResponseEntity.ok(applicationService.updateNote(SecurityUtils.requireCurrentUserId(), id, request));
    }

    @DeleteMapping("/notes/{id}")
    @Operation(summary = "Delete a note")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        applicationService.deleteNote(SecurityUtils.requireCurrentUserId(), id);
        return ResponseEntity.noContent().build();
    }
}
