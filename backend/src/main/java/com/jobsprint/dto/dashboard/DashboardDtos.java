package com.jobsprint.dto.dashboard;

import com.jobsprint.dto.followup.FollowUpDtos;

import java.util.Map;

public final class DashboardDtos {
    private DashboardDtos() {}

    public record DashboardSummaryResponse(
            long totalApplications,
            long applicationsSubmitted,
            long underReview,
            long upcomingInterviews,
            long offersReceived,
            long rejectedApplications,
            long pendingFollowUps,
            long overdueFollowUps,
            java.util.List<FollowUpDtos.FollowUpResponse> followUpsDueSoon,
            Map<String, String> metricDefinitions
    ) {}
}
