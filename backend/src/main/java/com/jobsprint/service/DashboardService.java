package com.jobsprint.service;

import com.jobsprint.dto.application.ApplicationDtos.ApplicationResponse;
import com.jobsprint.dto.dashboard.DashboardDtos.DashboardSummaryResponse;
import com.jobsprint.dto.followup.FollowUpDtos.FollowUpResponse;
import com.jobsprint.dto.interview.InterviewDtos.InterviewResponse;
import com.jobsprint.entity.FollowUp;
import com.jobsprint.entity.JobApplication;
import com.jobsprint.entity.enums.ApplicationStatus;
import com.jobsprint.entity.enums.InterviewStatus;
import com.jobsprint.repository.FollowUpRepository;
import com.jobsprint.repository.InterviewRepository;
import com.jobsprint.repository.JobApplicationRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class DashboardService {

    private static final List<InterviewStatus> ACTIVE_INTERVIEW_STATUSES =
            List.of(InterviewStatus.SCHEDULED, InterviewStatus.RESCHEDULED);

    private final JobApplicationRepository applicationRepository;
    private final InterviewRepository interviewRepository;
    private final FollowUpRepository followUpRepository;
    private final ApplicationService applicationService;
    private final InterviewService interviewService;
    private final FollowUpService followUpService;

    public DashboardService(
            JobApplicationRepository applicationRepository,
            InterviewRepository interviewRepository,
            FollowUpRepository followUpRepository,
            ApplicationService applicationService,
            InterviewService interviewService,
            FollowUpService followUpService) {
        this.applicationRepository = applicationRepository;
        this.interviewRepository = interviewRepository;
        this.followUpRepository = followUpRepository;
        this.applicationService = applicationService;
        this.interviewService = interviewService;
        this.followUpService = followUpService;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getSummary(Long userId, LocalDate fromDate, LocalDate toDate) {
        List<JobApplication> apps = applicationRepository.findForAnalytics(userId, fromDate, toDate, null);

        long total = apps.size();
        long submitted = apps.stream()
                .filter(a -> a.getStatus() != ApplicationStatus.SAVED)
                .count();
        long underReview = apps.stream()
                .filter(a -> a.getStatus() == ApplicationStatus.UNDER_REVIEW
                        || a.getStatus() == ApplicationStatus.SHORTLISTED)
                .count();
        long offers = apps.stream()
                .filter(a -> a.getStatus() == ApplicationStatus.OFFER_RECEIVED
                        || a.getStatus() == ApplicationStatus.ACCEPTED)
                .count();
        long rejected = apps.stream()
                .filter(a -> a.getStatus() == ApplicationStatus.REJECTED)
                .count();

        Instant now = Instant.now();
        long upcomingInterviews = interviewRepository.countUpcoming(userId, ACTIVE_INTERVIEW_STATUSES, now);
        long pendingFollowUps = followUpRepository.countByUserIdAndCompletedFalse(userId);
        long overdueFollowUps = followUpRepository.countByUserIdAndCompletedFalseAndDueAtBefore(userId, now);

        Instant soonCutoff = now.plus(7, ChronoUnit.DAYS);
        List<FollowUpResponse> dueSoon = followUpRepository.findByUserWithApplication(userId, null).stream()
                .filter(f -> !f.isCompleted() && !f.getDueAt().isAfter(soonCutoff))
                .limit(5)
                .map(f -> followUpService.toResponse(f, now))
                .toList();

        Map<String, String> definitions = new LinkedHashMap<>();
        definitions.put("totalApplications", "All job applications tracked in the selected date range (including Saved).");
        definitions.put("applicationsSubmitted", "Applications whose current status is beyond Saved (Applied through Accepted/Rejected/Withdrawn).");
        definitions.put("underReview", "Applications currently in Under Review or Shortlisted status.");
        definitions.put("upcomingInterviews", "Scheduled or rescheduled interview rounds occurring at or after the current time.");
        definitions.put("offersReceived", "Applications currently in Offer Received or Accepted status.");
        definitions.put("rejectedApplications", "Applications currently in Rejected status.");
        definitions.put("pendingFollowUps", "All incomplete follow-ups across your applications.");
        definitions.put("overdueFollowUps", "Incomplete follow-ups whose due timestamp is in the past.");

        return new DashboardSummaryResponse(
                total,
                submitted,
                underReview,
                upcomingInterviews,
                offers,
                rejected,
                pendingFollowUps,
                overdueFollowUps,
                dueSoon,
                definitions
        );
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> getRecentApplications(Long userId, int limit) {
        int safeLimit = Math.min(Math.max(1, limit), 25);
        return applicationRepository.findByUserIdOrderByUpdatedAtDesc(userId, PageRequest.of(0, safeLimit))
                .stream()
                .map(a -> applicationService.toResponse(a, false))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<InterviewResponse> getUpcomingInterviews(Long userId, int limit) {
        int safeLimit = Math.min(Math.max(1, limit), 25);
        return interviewRepository.findUpcoming(userId, ACTIVE_INTERVIEW_STATUSES, Instant.now(), PageRequest.of(0, safeLimit))
                .stream()
                .map(interviewService::toResponse)
                .toList();
    }
}
