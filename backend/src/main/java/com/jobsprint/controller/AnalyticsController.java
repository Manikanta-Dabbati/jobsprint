package com.jobsprint.controller;

import com.jobsprint.dto.analytics.AnalyticsDtos.*;
import com.jobsprint.security.SecurityUtils;
import com.jobsprint.service.AnalyticsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1/analytics")
@Tag(name = "Analytics", description = "Hiring funnel, conversion rates, activity trends, and source breakdowns")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/activity")
    @Operation(summary = "Applications, interviews, and offers grouped by month or week")
    public ResponseEntity<ActivityResponse> activity(
            @RequestParam(defaultValue = "month") String granularity,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) String source) {
        return ResponseEntity.ok(analyticsService.getActivity(
                SecurityUtils.requireCurrentUserId(), granularity, fromDate, toDate, source));
    }

    @GetMapping("/status-distribution")
    @Operation(summary = "Current status breakdown across applications")
    public ResponseEntity<DistributionResponse> statusDistribution(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) String source) {
        return ResponseEntity.ok(analyticsService.getStatusDistribution(
                SecurityUtils.requireCurrentUserId(), fromDate, toDate, source));
    }

    @GetMapping("/sources")
    @Operation(summary = "Breakdown by application source and work mode")
    public ResponseEntity<SourcesResponse> sources(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) String source) {
        return ResponseEntity.ok(analyticsService.getSources(
                SecurityUtils.requireCurrentUserId(), fromDate, toDate, source));
    }

    @GetMapping("/funnel")
    @Operation(summary = "Hiring funnel progression derived from application and status history data")
    public ResponseEntity<FunnelResponse> funnel(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) String source) {
        return ResponseEntity.ok(analyticsService.getFunnel(
                SecurityUtils.requireCurrentUserId(), fromDate, toDate, source));
    }

    @GetMapping("/conversion")
    @Operation(summary = "Conversion rates and average velocity metrics with documented denominators")
    public ResponseEntity<ConversionResponse> conversion(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) String source) {
        return ResponseEntity.ok(analyticsService.getConversion(
                SecurityUtils.requireCurrentUserId(), fromDate, toDate, source));
    }
}
