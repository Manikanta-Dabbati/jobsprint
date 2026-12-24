package com.jobsprint.dto.analytics;

import java.util.List;
import java.util.Map;

public final class AnalyticsDtos {
    private AnalyticsDtos() {}

    public record ActivityPoint(
            String period,
            long applications,
            long interviews,
            long offers
    ) {}

    public record ActivityResponse(
            String granularity,
            List<ActivityPoint> points
    ) {}

    public record LabelCount(
            String label,
            long count,
            double percentage
    ) {}

    public record DistributionResponse(
            long total,
            List<LabelCount> items
    ) {}

    public record SourcesResponse(
            long total,
            List<LabelCount> sources,
            List<LabelCount> workModes
    ) {}

    public record FunnelStage(
            String stage,
            long count,
            double percentageOfSubmitted
    ) {}

    public record FunnelResponse(
            long submittedDenominator,
            List<FunnelStage> stages,
            String methodology
    ) {}

    public record ConversionResponse(
            long totalTracked,
            long submittedCount,
            long savedExcludedCount,
            long withdrawnCount,
            long reachedInterviewCount,
            long reachedOfferCount,
            long rejectedCount,
            double interviewConversionRate,
            double offerRate,
            double rejectionRate,
            Double avgDaysToFirstInterview,
            Double avgDaysToOffer,
            Map<String, String> definitions
    ) {}
}
