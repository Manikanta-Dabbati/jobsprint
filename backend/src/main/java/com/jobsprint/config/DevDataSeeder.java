package com.jobsprint.config;

import com.jobsprint.entity.*;
import com.jobsprint.entity.enums.*;
import com.jobsprint.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Opt-in development seed. Runs ONLY when SPRING_PROFILES_ACTIVE=dev AND JOBSPRINT_SEED_ENABLED=true.
 * Never activates in production.
 */
@Component
@Profile("dev")
@ConditionalOnProperty(prefix = "jobsprint.seed", name = "enabled", havingValue = "true")
public class DevDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DevDataSeeder.class);

    private final UserRepository userRepository;
    private final UserPreferencesRepository preferencesRepository;
    private final JobApplicationRepository applicationRepository;
    private final StatusHistoryRepository statusHistoryRepository;
    private final ApplicationNoteRepository noteRepository;
    private final InterviewRepository interviewRepository;
    private final FollowUpRepository followUpRepository;
    private final PasswordEncoder passwordEncoder;

    public DevDataSeeder(
            UserRepository userRepository,
            UserPreferencesRepository preferencesRepository,
            JobApplicationRepository applicationRepository,
            StatusHistoryRepository statusHistoryRepository,
            ApplicationNoteRepository noteRepository,
            InterviewRepository interviewRepository,
            FollowUpRepository followUpRepository,
            PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.preferencesRepository = preferencesRepository;
        this.applicationRepository = applicationRepository;
        this.statusHistoryRepository = statusHistoryRepository;
        this.noteRepository = noteRepository;
        this.interviewRepository = interviewRepository;
        this.followUpRepository = followUpRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        String demoEmail = "alex.rivera@example.test";
        if (userRepository.existsByEmailIgnoreCase(demoEmail)) {
            log.info("Development seed user already exists; skipping.");
            return;
        }

        User user = new User();
        user.setEmail(demoEmail);
        user.setFullName("Alex Rivera");
        user.setPasswordHash(passwordEncoder.encode("DemoPass123!"));
        user.setEmailVerified(true);
        user.setTimeZone("America/New_York");
        user.setExpectedSalary(new BigDecimal("145000.00"));
        user.setExpectedSalaryCurrency("USD");
        user.setPreferredWorkModes("REMOTE,HYBRID");
        user.getSkills().addAll(List.of(
                new UserSkill(user, "Java"),
                new UserSkill(user, "Spring Boot"),
                new UserSkill(user, "React"),
                new UserSkill(user, "TypeScript"),
                new UserSkill(user, "MySQL")
        ));
        user.getTargetRoles().addAll(List.of(
                new UserTargetRole(user, "Senior Full-Stack Engineer"),
                new UserTargetRole(user, "Backend Engineer")
        ));
        user.getPreferredLocations().addAll(List.of(
                new UserPreferredLocation(user, "New York, NY"),
                new UserPreferredLocation(user, "Remote (US)")
        ));
        user = userRepository.save(user);

        UserPreferences prefs = new UserPreferences();
        prefs.setUser(user);
        prefs.setTheme(ThemePreference.SYSTEM);
        preferencesRepository.save(prefs);

        LocalDate today = LocalDate.now();

        JobApplication app1 = createApp(user, "Northstar Cloud", "Senior Full-Stack Engineer", "Remote (US)",
                WorkMode.REMOTE, EmploymentType.FULL_TIME, new BigDecimal("140000"), new BigDecimal("165000"),
                "LinkedIn", ApplicationStatus.INTERVIEW_SCHEDULED, Priority.HIGH,
                today.minusDays(20), today.minusDays(18), List.of("Java", "React", "TypeScript", "MySQL"));

        recordHistory(app1, user, null, ApplicationStatus.APPLIED, "Submitted directly", Instant.now().minus(18, ChronoUnit.DAYS));
        recordHistory(app1, user, ApplicationStatus.APPLIED, ApplicationStatus.UNDER_REVIEW, "Recruiter screen passed", Instant.now().minus(12, ChronoUnit.DAYS));
        recordHistory(app1, user, ApplicationStatus.UNDER_REVIEW, ApplicationStatus.INTERVIEW_SCHEDULED, "Technical loop scheduled", Instant.now().minus(5, ChronoUnit.DAYS));

        ApplicationNote note1 = new ApplicationNote();
        note1.setApplication(app1);
        note1.setUser(user);
        note1.setTitle("Recruiter Call Summary");
        note1.setContent("Team builds multi-tenant observability dashboards. 4-round loop: Technical, System Design, Hiring Manager.");
        noteRepository.save(note1);

        Interview interview1 = new Interview();
        interview1.setApplication(app1);
        interview1.setUser(user);
        interview1.setRoundName("System Design Deep Dive");
        interview1.setRoundNumber(2);
        interview1.setInterviewType(InterviewType.SYSTEM_DESIGN);
        interview1.setScheduledAt(Instant.now().plus(2, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS));
        interview1.setTimeZone("America/New_York");
        interview1.setMode(InterviewMode.ONLINE);
        interview1.setMeetingUrlOrLocation("https://meet.example.test/northstar-loop");
        interview1.setInterviewerName("Priya Nair (Staff Engineer)");
        interview1.setPreparationNotes("Review multi-tenant rate limiting, MySQL indexing, and event-driven alerting.");
        interview1.setStatus(InterviewStatus.SCHEDULED);
        interview1.getChecklistItems().addAll(List.of(
                new InterviewChecklistItem(interview1, "Review Northstar engineering blog posts", true, 0),
                new InterviewChecklistItem(interview1, "Prepare 3 architecture stories", false, 1),
                new InterviewChecklistItem(interview1, "Test microphone and screen share", false, 2)
        ));
        interviewRepository.save(interview1);

        FollowUp fu1 = new FollowUp();
        fu1.setApplication(app1);
        fu1.setUser(user);
        fu1.setDueAt(Instant.now().plus(3, ChronoUnit.DAYS));
        fu1.setNotes("Send thank-you note to Priya and recruiter after System Design interview.");
        followUpRepository.save(fu1);

        JobApplication app2 = createApp(user, "Helios FinTech", "Staff Backend Engineer", "New York, NY",
                WorkMode.HYBRID, EmploymentType.FULL_TIME, new BigDecimal("155000"), new BigDecimal("180000"),
                "Referral", ApplicationStatus.OFFER_RECEIVED, Priority.HIGH,
                today.minusDays(32), today.minusDays(30), List.of("Java", "Spring Boot", "PostgreSQL", "Kafka"));
        recordHistory(app2, user, null, ApplicationStatus.APPLIED, "Employee referral", Instant.now().minus(30, ChronoUnit.DAYS));
        recordHistory(app2, user, ApplicationStatus.APPLIED, ApplicationStatus.INTERVIEW_SCHEDULED, "Fast-tracked to panel", Instant.now().minus(22, ChronoUnit.DAYS));
        recordHistory(app2, user, ApplicationStatus.INTERVIEW_SCHEDULED, ApplicationStatus.OFFER_RECEIVED, "Verbal and written offer received", Instant.now().minus(2, ChronoUnit.DAYS));

        FollowUp fu2 = new FollowUp();
        fu2.setApplication(app2);
        fu2.setUser(user);
        fu2.setDueAt(Instant.now().plus(18, ChronoUnit.HOURS));
        fu2.setNotes("Review equity vesting schedule and respond to offer details.");
        followUpRepository.save(fu2);

        JobApplication app3 = createApp(user, "Verdant BioSystems", "Platform Engineer", "Boston, MA",
                WorkMode.HYBRID, EmploymentType.FULL_TIME, new BigDecimal("130000"), new BigDecimal("150000"),
                "Company Career Page", ApplicationStatus.UNDER_REVIEW, Priority.MEDIUM,
                today.minusDays(10), today.minusDays(9), List.of("Java", "Docker", "AWS"));
        recordHistory(app3, user, null, ApplicationStatus.APPLIED, "Applied via portal", Instant.now().minus(9, ChronoUnit.DAYS));
        recordHistory(app3, user, ApplicationStatus.APPLIED, ApplicationStatus.UNDER_REVIEW, "Hiring manager reviewing resume", Instant.now().minus(4, ChronoUnit.DAYS));

        FollowUp fu3 = new FollowUp();
        fu3.setApplication(app3);
        fu3.setUser(user);
        fu3.setDueAt(Instant.now().minus(6, ChronoUnit.HOURS));
        fu3.setNotes("Check in with recruiting coordinator on timeline.");
        followUpRepository.save(fu3);

        JobApplication app4 = createApp(user, "Cobalt Commerce", "Software Engineer II", "Austin, TX",
                WorkMode.ON_SITE, EmploymentType.FULL_TIME, new BigDecimal("120000"), new BigDecimal("138000"),
                "Wellfound", ApplicationStatus.REJECTED, Priority.LOW,
                today.minusDays(40), today.minusDays(39), List.of("TypeScript", "Node.js", "React"));
        recordHistory(app4, user, null, ApplicationStatus.APPLIED, "Submitted", Instant.now().minus(39, ChronoUnit.DAYS));
        recordHistory(app4, user, ApplicationStatus.APPLIED, ApplicationStatus.INTERVIEW_COMPLETED, "Coding round done", Instant.now().minus(28, ChronoUnit.DAYS));
        recordHistory(app4, user, ApplicationStatus.INTERVIEW_COMPLETED, ApplicationStatus.REJECTED, "Role filled internally", Instant.now().minus(21, ChronoUnit.DAYS));

        JobApplication app5 = createApp(user, "SignalCraft Labs", "Full-Stack Product Engineer", "Remote",
                WorkMode.REMOTE, EmploymentType.FULL_TIME, new BigDecimal("145000"), new BigDecimal("160000"),
                "LinkedIn", ApplicationStatus.SAVED, Priority.MEDIUM,
                today.minusDays(2), null, List.of("React", "TypeScript", "Java"));
        recordHistory(app5, user, null, ApplicationStatus.SAVED, "Bookmarked for tailoring resume", Instant.now().minus(2, ChronoUnit.DAYS));

        log.info("Seeded opt-in development demo data for {}", demoEmail);
    }

    private JobApplication createApp(
            User user, String company, String title, String location, WorkMode workMode, EmploymentType empType,
            BigDecimal salMin, BigDecimal salMax, String source, ApplicationStatus status, Priority priority,
            LocalDate dateSaved, LocalDate dateApplied, List<String> skills) {
        JobApplication app = new JobApplication();
        app.setUser(user);
        app.setCompanyName(company);
        app.setJobTitle(title);
        app.setJobLocation(location);
        app.setWorkMode(workMode);
        app.setEmploymentType(empType);
        app.setSalaryMin(salMin);
        app.setSalaryMax(salMax);
        app.setSalaryCurrency("USD");
        app.setPayPeriod(PayPeriod.ANNUAL);
        app.setApplicationSource(source);
        app.setJobPostingUrl("https://careers.example.test/" + company.toLowerCase().replace(" ", "-"));
        app.setDateSaved(dateSaved);
        app.setDateApplied(dateApplied);
        app.setStatus(status);
        app.setPriority(priority);
        app.setJobDescription("Build reliable customer-facing features and scalable backend APIs.");
        for (String s : skills) {
            app.getSkills().add(new ApplicationSkill(app, s));
        }
        return applicationRepository.save(app);
    }

    private void recordHistory(JobApplication app, User user, ApplicationStatus from, ApplicationStatus to, String note, Instant at) {
        StatusHistory h = new StatusHistory();
        h.setApplication(app);
        h.setUser(user);
        h.setFromStatus(from);
        h.setToStatus(to);
        h.setNote(note);
        h.setChangedAt(at);
        statusHistoryRepository.save(h);
    }
}
