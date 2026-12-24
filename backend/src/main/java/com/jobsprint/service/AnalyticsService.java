package com.jobsprint.service;

import com.jobsprint.dto.analytics.AnalyticsDtos.*;
import com.jobsprint.entity.Interview;
import com.jobsprint.entity.JobApplication;
import com.jobsprint.entity.StatusHistory;
import com.jobsprint.entity.enums.ApplicationStatus;
import com.jobsprint.repository.InterviewRepository;
import com.jobsprint.repository.JobApplicationRepository;
import com.jobsprint.repository.StatusHistoryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.time.temporal.WeekFields;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AnalyticsService {

    private static final Set<ApplicationStatus> INTERVIEW_STAGE_STATUSES = Set.of(
            ApplicationStatus.INTERVIEW_SCHEDULED,
            ApplicationStatus.INTERVIEW_COMPLETED,
            ApplicationStatus.OFFER_RECEIVED,
            ApplicationStatus.ACCEPTED
    );

    private static final Set<ApplicationStatus> REVIEW_STAGE_STATUSES = Set.of(
            ApplicationStatus.UNDER_REVIEW,
            ApplicationStatus.SHORTLISTED,
            ApplicationStatus.INTERVIEW_SCHEDULED,
            ApplicationStatus.INTERVIEW_COMPLETED,
            ApplicationStatus.OFFER_RECEIVED,
            ApplicationStatus.ACCEPTED
    );

    private static final Set<ApplicationStatus> OFFER_STAGE_STATUSES = Set.of(
            ApplicationStatus.OFFER_RECEIVED,
            ApplicationStatus.ACCEPTED
    );

    private final JobApplicationRepository applicationRepository;
    private final StatusHistoryRepository statusHistoryRepository;
    private final InterviewRepository interviewRepository;

    public AnalyticsService(
            JobApplicationRepository applicationRepository,
            StatusHistoryRepository statusHistoryRepository,
            InterviewRepository interviewRepository) {
        this.applicationRepository = applicationRepository;
        this.statusHistoryRepository = statusHistoryRepository;
        this.interviewRepository = interviewRepository;
    }

    @Transactional(readOnly = true)
    public ActivityResponse getActivity(Long userId, String granularity, LocalDate fromDate, LocalDate toDate, String source) {
        boolean weekly = "week".equalsIgnoreCase(granularity);
        String resolvedGranularity = weekly ? "week" : "month";

        List<JobApplication> apps = applicationRepository.findForAnalytics(userId, fromDate, toDate, normalizeSource(source));
        Set<Long> appIds = apps.stream().map(JobApplication::getId).collect(Collectors.toSet());

        Map<String, long[]> buckets = new TreeMap<>();

        for (JobApplication app : apps) {
            LocalDate effectiveDate = app.getDateApplied() != null ? app.getDateApplied() : app.getDateSaved();
            String key = bucketKey(effectiveDate, weekly);
            buckets.computeIfAbsent(key, k -> new long[3])[0]++;
        }

        if (!appIds.isEmpty()) {
            List<Interview> interviews = interviewRepository.findByUserIdOrderByScheduledAtAsc(userId);
            for (Interview i : interviews) {
                if (!appIds.contains(i.getApplication().getId())) continue;
                LocalDate d = i.getScheduledAt().atZone(ZoneOffset.UTC).toLocalDate();
                if (fromDate != null && d.isBefore(fromDate)) continue;
                if (toDate != null && d.isAfter(toDate)) continue;
                buckets.computeIfAbsent(bucketKey(d, weekly), k -> new long[3])[1]++;
            }

            List<StatusHistory> histories = statusHistoryRepository.findByUserIdOrderByChangedAtAsc(userId);
            Set<Long> offerCountedApps = new HashSet<>();
            for (StatusHistory h : histories) {
                if (!appIds.contains(h.getApplication().getId())) continue;
                if (h.getToStatus() == ApplicationStatus.OFFER_RECEIVED && offerCountedApps.add(h.getApplication().getId())) {
                    LocalDate d = h.getChangedAt().atZone(ZoneOffset.UTC).toLocalDate();
                    if (fromDate != null && d.isBefore(fromDate)) continue;
                    if (toDate != null && d.isAfter(toDate)) continue;
                    buckets.computeIfAbsent(bucketKey(d, weekly), k -> new long[3])[2]++;
                }
            }
        }

        List<ActivityPoint> points = buckets.entrySet().stream()
                .map(e -> new ActivityPoint(e.getKey(), e.getValue()[0], e.getValue()[1], e.getValue()[2]))
                .toList();

        return new ActivityResponse(resolvedGranularity, points);
    }

    @Transactional(readOnly = true)
    public DistributionResponse getStatusDistribution(Long userId, LocalDate fromDate, LocalDate toDate, String source) {
        List<JobApplication> apps = applicationRepository.findForAnalytics(userId, fromDate, toDate, normalizeSource(source));
        long total = apps.size();
        Map<ApplicationStatus, Long> counts = apps.stream()
                .collect(Collectors.groupingBy(JobApplication::getStatus, Collectors.counting()));

        List<LabelCount> items = Arrays.stream(ApplicationStatus.values())
                .map(st -> {
                    long c = counts.getOrDefault(st, 0L);
                    return new LabelCount(st.name(), c, pct(c, total));
                })
                .filter(item -> item.count() > 0)
                .toList();

        return new DistributionResponse(total, items);
    }

    @Transactional(readOnly = true)
    public SourcesResponse getSources(Long userId, LocalDate fromDate, LocalDate toDate, String source) {
        List<JobApplication> apps = applicationRepository.findForAnalytics(userId, fromDate, toDate, normalizeSource(source));
        long total = apps.size();

        Map<String, Long> sourceCounts = apps.stream()
                .collect(Collectors.groupingBy(
                        a -> (a.getApplicationSource() == null || a.getApplicationSource().isBlank())
                                ? "Unspecified"
                                : a.getApplicationSource().trim(),
                        Collectors.counting()));

        List<LabelCount> sources = sourceCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(e -> new LabelCount(e.getKey(), e.getValue(), pct(e.getValue(), total)))
                .toList();

        Map<String, Long> workModeCounts = apps.stream()
                .collect(Collectors.groupingBy(a -> a.getWorkMode().name(), Collectors.counting()));

        List<LabelCount> workModes = workModeCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(e -> new LabelCount(e.getKey(), e.getValue(), pct(e.getValue(), total)))
                .toList();

        return new SourcesResponse(total, sources, workModes);
    }

    @Transactional(readOnly = true)
    public FunnelResponse getFunnel(Long userId, LocalDate fromDate, LocalDate toDate, String source) {
        List<JobApplication> apps = applicationRepository.findForAnalytics(userId, fromDate, toDate, normalizeSource(source));
        Map<Long, List<StatusHistory>> historyByApp = groupHistoryByApp(userId);
        Set<Long> appsWithInterviews = interviewRepository.findByUserIdOrderByScheduledAtAsc(userId).stream()
                .map(i -> i.getApplication().getId())
                .collect(Collectors.toSet());

        List<JobApplication> submittedApps = apps.stream()
                .filter(a -> isSubmitted(a, historyByApp.getOrDefault(a.getId(), List.of())))
                .toList();

        long submittedCount = submittedApps.size();
        long reviewCount = submittedApps.stream()
                .filter(a -> reachedAny(a, historyByApp.getOrDefault(a.getId(), List.of()), REVIEW_STAGE_STATUSES)
                        || appsWithInterviews.contains(a.getId()))
                .count();
        long interviewCount = submittedApps.stream()
                .filter(a -> reachedAny(a, historyByApp.getOrDefault(a.getId(), List.of()), INTERVIEW_STAGE_STATUSES)
                        || appsWithInterviews.contains(a.getId()))
                .count();
        long offerCount = submittedApps.stream()
                .filter(a -> reachedAny(a, historyByApp.getOrDefault(a.getId(), List.of()), OFFER_STAGE_STATUSES))
                .count();
        long acceptedCount = submittedApps.stream()
                .filter(a -> a.getStatus() == ApplicationStatus.ACCEPTED
                        || reachedAny(a, historyByApp.getOrDefault(a.getId(), List.of()), Set.of(ApplicationStatus.ACCEPTED)))
                .count();

        List<FunnelStage> stages = List.of(
                new FunnelStage("Submitted", submittedCount, pct(submittedCount, submittedCount)),
                new FunnelStage("Under Review / Shortlisted", reviewCount, pct(reviewCount, submittedCount)),
                new FunnelStage("Interview", interviewCount, pct(interviewCount, submittedCount)),
                new FunnelStage("Offer", offerCount, pct(offerCount, submittedCount)),
                new FunnelStage("Accepted", acceptedCount, pct(acceptedCount, submittedCount))
        );

        String methodology = "Funnel denominator is all submitted applications (Saved-only drafts are excluded). "
                + "Stage reach is computed from both current status and recorded status history (plus scheduled interviews), "
                + "so applications that reached Interview before Rejection still count in Interview.";

        return new FunnelResponse(submittedCount, stages, methodology);
    }

    @Transactional(readOnly = true)
    public ConversionResponse getConversion(Long userId, LocalDate fromDate, LocalDate toDate, String source) {
        List<JobApplication> apps = applicationRepository.findForAnalytics(userId, fromDate, toDate, normalizeSource(source));
        Map<Long, List<StatusHistory>> historyByApp = groupHistoryByApp(userId);
        Map<Long, List<Interview>> interviewsByApp = interviewRepository.findByUserIdOrderByScheduledAtAsc(userId)
                .stream()
                .collect(Collectors.groupingBy(i -> i.getApplication().getId()));

        long totalTracked = apps.size();
        List<JobApplication> submittedApps = new ArrayList<>();
        long savedExcluded = 0;
        long withdrawnCount = 0;

        for (JobApplication app : apps) {
            List<StatusHistory> hist = historyByApp.getOrDefault(app.getId(), List.of());
            if (isSubmitted(app, hist)) {
                submittedApps.add(app);
            } else {
                savedExcluded++;
            }
            if (app.getStatus() == ApplicationStatus.WITHDRAWN) {
                withdrawnCount++;
            }
        }

        long submittedCount = submittedApps.size();
        long reachedInterview = 0;
        long reachedOffer = 0;
        long rejectedCount = 0;

        List<Double> daysToInterviewSamples = new ArrayList<>();
        List<Double> daysToOfferSamples = new ArrayList<>();

        for (JobApplication app : submittedApps) {
            List<StatusHistory> hist = historyByApp.getOrDefault(app.getId(), List.of());
            List<Interview> appInterviews = interviewsByApp.getOrDefault(app.getId(), List.of());

            boolean hadInterview = reachedAny(app, hist, INTERVIEW_STAGE_STATUSES) || !appInterviews.isEmpty();
            boolean hadOffer = reachedAny(app, hist, OFFER_STAGE_STATUSES);
            if (hadInterview) reachedInterview++;
            if (hadOffer) reachedOffer++;
            if (app.getStatus() == ApplicationStatus.REJECTED) rejectedCount++;

            Instant appliedAt = resolveAppliedInstant(app, hist);
            if (appliedAt != null) {
                Instant firstInterviewAt = resolveFirstStageInstant(hist, Set.of(
                        ApplicationStatus.INTERVIEW_SCHEDULED, ApplicationStatus.INTERVIEW_COMPLETED));
                if (firstInterviewAt == null && !appInterviews.isEmpty()) {
                    firstInterviewAt = appInterviews.get(0).getScheduledAt();
                }
                if (firstInterviewAt != null && !firstInterviewAt.isBefore(appliedAt)) {
                    double days = ChronoUnit.HOURS.between(appliedAt, firstInterviewAt) / 24.0;
                    daysToInterviewSamples.add(days);
                }

                Instant firstOfferAt = resolveFirstStageInstant(hist, OFFER_STAGE_STATUSES);
                if (firstOfferAt != null && !firstOfferAt.isBefore(appliedAt)) {
                    double days = ChronoUnit.HOURS.between(appliedAt, firstOfferAt) / 24.0;
                    daysToOfferSamples.add(days);
                }
            }
        }

        Map<String, String> definitions = new LinkedHashMap<>();
        definitions.put("submittedCount", "Applications that have moved past Saved (or have a dateApplied). Saved-only applications are excluded from rate denominators; Withdrawn applications that were previously submitted remain in the submitted denominator.");
        definitions.put("interviewConversionRate", "(Submitted applications that reached Interview stage or have an interview scheduled / submittedCount) * 100.");
        definitions.put("offerRate", "(Submitted applications that reached Offer Received or Accepted / submittedCount) * 100.");
        definitions.put("rejectionRate", "(Submitted applications currently in Rejected status / submittedCount) * 100.");
        definitions.put("avgDaysToFirstInterview", "Average calendar days between application date (dateApplied or first Applied status change) and the first Interview status change or interview date; null when no completed sample exists.");
        definitions.put("avgDaysToOffer", "Average calendar days between application date and the first Offer Received / Accepted status change; null when no sample exists.");

        return new ConversionResponse(
                totalTracked,
                submittedCount,
                savedExcluded,
                withdrawnCount,
                reachedInterview,
                reachedOffer,
                rejectedCount,
                pct(reachedInterview, submittedCount),
                pct(reachedOffer, submittedCount),
                pct(rejectedCount, submittedCount),
                averageOrNull(daysToInterviewSamples),
                averageOrNull(daysToOfferSamples),
                definitions
        );
    }

    private Map<Long, List<StatusHistory>> groupHistoryByApp(Long userId) {
        return statusHistoryRepository.findByUserIdOrderByChangedAtAsc(userId)
                .stream()
                .collect(Collectors.groupingBy(h -> h.getApplication().getId()));
    }

    private boolean isSubmitted(JobApplication app, List<StatusHistory> history) {
        if (app.getStatus() != ApplicationStatus.SAVED && app.getStatus() != ApplicationStatus.WITHDRAWN) {
            return true;
        }
        if (app.getDateApplied() != null) {
            return true;
        }
        return history.stream().anyMatch(h ->
                h.getToStatus() != ApplicationStatus.SAVED && h.getToStatus() != ApplicationStatus.WITHDRAWN);
    }

    private boolean reachedAny(JobApplication app, List<StatusHistory> history, Set<ApplicationStatus> targets) {
        if (targets.contains(app.getStatus())) {
            return true;
        }
        return history.stream().anyMatch(h -> targets.contains(h.getToStatus()));
    }

    private Instant resolveAppliedInstant(JobApplication app, List<StatusHistory> history) {
        if (app.getDateApplied() != null) {
            return app.getDateApplied().atStartOfDay(ZoneOffset.UTC).toInstant();
        }
        return history.stream()
                .filter(h -> h.getToStatus() != ApplicationStatus.SAVED)
                .map(StatusHistory::getChangedAt)
                .findFirst()
                .orElse(null);
    }

    private Instant resolveFirstStageInstant(List<StatusHistory> history, Set<ApplicationStatus> targets) {
        return history.stream()
                .filter(h -> targets.contains(h.getToStatus()))
                .map(StatusHistory::getChangedAt)
                .findFirst()
                .orElse(null);
    }

    private String bucketKey(LocalDate date, boolean weekly) {
        if (weekly) {
            WeekFields wf = WeekFields.ISO;
            int week = date.get(wf.weekOfWeekBasedYear());
            int year = date.get(wf.weekBasedYear());
            return String.format("%d-W%02d", year, week);
        }
        return date.format(DateTimeFormatter.ofPattern("yyyy-MM"));
    }

    private double pct(long part, long total) {
        if (total <= 0) return 0.0;
        return Math.round((part * 1000.0) / total) / 10.0;
    }

    private Double averageOrNull(List<Double> values) {
        if (values.isEmpty()) return null;
        double avg = values.stream().mapToDouble(Double::doubleValue).average().orElse(0.0);
        return Math.round(avg * 10.0) / 10.0;
    }

    private String normalizeSource(String source) {
        return (source == null || source.isBlank()) ? null : source.trim();
    }
}
