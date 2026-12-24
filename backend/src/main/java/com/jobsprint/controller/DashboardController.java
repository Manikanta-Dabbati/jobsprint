package com.jobsprint.controller;

import com.jobsprint.dto.application.ApplicationDtos.ApplicationResponse;
import com.jobsprint.dto.dashboard.DashboardDtos.DashboardSummaryResponse;
import com.jobsprint.dto.interview.InterviewDtos.InterviewResponse;
import com.jobsprint.security.SecurityUtils;
import com.jobsprint.service.DashboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/dashboard")
@Tag(name = "Dashboard", description = "Live database-backed dashboard summary, recent applications, and upcoming interviews")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/summary")
    @Operation(summary = "Get live dashboard summary metrics and definitions")
    public ResponseEntity<DashboardSummaryResponse> summary(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return ResponseEntity.ok(dashboardService.getSummary(SecurityUtils.requireCurrentUserId(), fromDate, toDate));
    }

    @GetMapping("/recent-applications")
    @Operation(summary = "Get recently updated applications")
    public ResponseEntity<List<ApplicationResponse>> recentApplications(
            @RequestParam(defaultValue = "6") int limit) {
        return ResponseEntity.ok(dashboardService.getRecentApplications(SecurityUtils.requireCurrentUserId(), limit));
    }

    @GetMapping("/upcoming-interviews")
    @Operation(summary = "Get upcoming scheduled interviews")
    public ResponseEntity<List<InterviewResponse>> upcomingInterviews(
            @RequestParam(defaultValue = "5") int limit) {
        return ResponseEntity.ok(dashboardService.getUpcomingInterviews(SecurityUtils.requireCurrentUserId(), limit));
    }
}
