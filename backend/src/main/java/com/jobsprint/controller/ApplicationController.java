package com.jobsprint.controller;

import com.jobsprint.dto.application.ApplicationDtos.*;
import com.jobsprint.dto.common.PageResponse;
import com.jobsprint.entity.enums.ApplicationStatus;
import com.jobsprint.entity.enums.Priority;
import com.jobsprint.entity.enums.WorkMode;
import com.jobsprint.security.SecurityUtils;
import com.jobsprint.service.ApplicationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/applications")
@Tag(name = "Applications", description = "Job application CRUD, search, filtering, status history, and CSV export")
public class ApplicationController {

    private final ApplicationService applicationService;

    public ApplicationController(ApplicationService applicationService) {
        this.applicationService = applicationService;
    }

    @PostMapping
    @Operation(summary = "Create a new job application")
    public ResponseEntity<ApplicationResponse> create(@Valid @RequestBody ApplicationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(applicationService.create(SecurityUtils.requireCurrentUserId(), request));
    }

    @GetMapping
    @Operation(summary = "Search, filter, sort, and paginate applications")
    public ResponseEntity<PageResponse<ApplicationResponse>> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) ApplicationStatus status,
            @RequestParam(required = false) Priority priority,
            @RequestParam(required = false) String source,
            @RequestParam(required = false) WorkMode workMode,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateTo,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "updatedAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {
        return ResponseEntity.ok(applicationService.search(
                SecurityUtils.requireCurrentUserId(),
                q, status, priority, source, workMode, dateFrom, dateTo,
                page, size, sortBy, sortDir
        ));
    }

    @GetMapping("/check-duplicate")
    @Operation(summary = "Check for potential duplicate applications by company and job title")
    public ResponseEntity<DuplicateCheckResponse> checkDuplicate(
            @RequestParam String companyName,
            @RequestParam String jobTitle,
            @RequestParam(required = false) Long excludeId) {
        return ResponseEntity.ok(applicationService.checkDuplicate(
                SecurityUtils.requireCurrentUserId(), companyName, jobTitle, excludeId));
    }

    @GetMapping("/export")
    @Operation(summary = "Export filtered applications as CSV with spreadsheet formula protection")
    public ResponseEntity<byte[]> exportCsv(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) ApplicationStatus status,
            @RequestParam(required = false) Priority priority,
            @RequestParam(required = false) String source,
            @RequestParam(required = false) WorkMode workMode,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateTo) {
        String csv = applicationService.exportCsv(
                SecurityUtils.requireCurrentUserId(), q, status, priority, source, workMode, dateFrom, dateTo);
        byte[] bytes = csv.getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"jobsprint-applications.csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(bytes);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a single application by ID")
    public ResponseEntity<ApplicationResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(applicationService.getById(SecurityUtils.requireCurrentUserId(), id));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an application")
    public ResponseEntity<ApplicationResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody ApplicationRequest request) {
        return ResponseEntity.ok(applicationService.update(SecurityUtils.requireCurrentUserId(), id, request));
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Update application status and record status history atomically")
    public ResponseEntity<ApplicationResponse> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody StatusUpdateRequest request) {
        return ResponseEntity.ok(applicationService.updateStatus(SecurityUtils.requireCurrentUserId(), id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete an application and its linked records")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        applicationService.delete(SecurityUtils.requireCurrentUserId(), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/history")
    @Operation(summary = "Get chronological status history timeline for an application")
    public ResponseEntity<List<StatusHistoryResponse>> getHistory(@PathVariable Long id) {
        return ResponseEntity.ok(applicationService.getHistory(SecurityUtils.requireCurrentUserId(), id));
    }
}
