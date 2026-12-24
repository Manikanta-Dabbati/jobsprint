package com.jobsprint.service;

import com.jobsprint.dto.application.ApplicationDtos.*;
import com.jobsprint.dto.common.PageResponse;
import com.jobsprint.entity.ApplicationNote;
import com.jobsprint.entity.ApplicationSkill;
import com.jobsprint.entity.JobApplication;
import com.jobsprint.entity.StatusHistory;
import com.jobsprint.entity.User;
import com.jobsprint.entity.enums.ApplicationStatus;
import com.jobsprint.entity.enums.EmploymentType;
import com.jobsprint.entity.enums.PayPeriod;
import com.jobsprint.entity.enums.Priority;
import com.jobsprint.entity.enums.WorkMode;
import com.jobsprint.exception.BadRequestException;
import com.jobsprint.exception.ConflictException;
import com.jobsprint.exception.ResourceNotFoundException;
import com.jobsprint.repository.ApplicationNoteRepository;
import com.jobsprint.repository.JobApplicationRepository;
import com.jobsprint.repository.StatusHistoryRepository;
import com.jobsprint.repository.UserRepository;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.net.URI;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

@Service
public class ApplicationService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of(
            "updatedAt", "createdAt", "companyName", "jobTitle", "status", "priority", "dateApplied", "dateSaved", "salaryMax"
    );

    private final JobApplicationRepository applicationRepository;
    private final StatusHistoryRepository statusHistoryRepository;
    private final ApplicationNoteRepository noteRepository;
    private final UserRepository userRepository;

    public ApplicationService(
            JobApplicationRepository applicationRepository,
            StatusHistoryRepository statusHistoryRepository,
            ApplicationNoteRepository noteRepository,
            UserRepository userRepository) {
        this.applicationRepository = applicationRepository;
        this.statusHistoryRepository = statusHistoryRepository;
        this.noteRepository = noteRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public ApplicationResponse create(Long userId, ApplicationRequest req) {
        validateApplicationRequest(req);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        JobApplication app = new JobApplication();
        app.setUser(user);
        applyRequestFields(app, req, true);

        boolean hasDuplicate = !applicationRepository
                .findPotentialDuplicates(userId, app.getCompanyName(), app.getJobTitle(), null)
                .isEmpty();

        app = applicationRepository.save(app);

        StatusHistory initial = new StatusHistory();
        initial.setApplication(app);
        initial.setUser(user);
        initial.setFromStatus(null);
        initial.setToStatus(app.getStatus());
        initial.setNote("Application created");
        statusHistoryRepository.save(initial);

        return toResponse(app, hasDuplicate);
    }

    @Transactional(readOnly = true)
    public PageResponse<ApplicationResponse> search(
            Long userId,
            String query,
            ApplicationStatus status,
            Priority priority,
            String source,
            WorkMode workMode,
            LocalDate dateFrom,
            LocalDate dateTo,
            int page,
            int size,
            String sortBy,
            String sortDir) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);
        String field = ALLOWED_SORT_FIELDS.contains(sortBy) ? sortBy : "updatedAt";
        Sort.Direction direction = "asc".equalsIgnoreCase(sortDir) ? Sort.Direction.ASC : Sort.Direction.DESC;
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(direction, field));

        Specification<JobApplication> spec = buildSpec(userId, query, status, priority, source, workMode, dateFrom, dateTo);
        Page<JobApplication> result = applicationRepository.findAll(spec, pageable);
        return PageResponse.from(result.map(app -> toResponse(app, false)));
    }

    @Transactional(readOnly = true)
    public ApplicationResponse getById(Long userId, Long applicationId) {
        JobApplication app = requireOwnedApplication(userId, applicationId);
        boolean hasDuplicate = !applicationRepository
                .findPotentialDuplicates(userId, app.getCompanyName(), app.getJobTitle(), app.getId())
                .isEmpty();
        return toResponse(app, hasDuplicate);
    }

    @Transactional
    public ApplicationResponse update(Long userId, Long applicationId, ApplicationRequest req) {
        validateApplicationRequest(req);
        JobApplication app = requireOwnedApplication(userId, applicationId);

        if (req.version() != null && !req.version().equals(app.getVersion())) {
            throw new ConflictException("CONCURRENT_MODIFICATION",
                    "This application was modified elsewhere. Please reload and try again.");
        }

        ApplicationStatus previousStatus = app.getStatus();
        applyRequestFields(app, req, false);
        app = applicationRepository.save(app);

        if (previousStatus != app.getStatus()) {
            recordStatusChange(app, app.getUser(), previousStatus, app.getStatus(), "Status updated");
        }

        boolean hasDuplicate = !applicationRepository
                .findPotentialDuplicates(userId, app.getCompanyName(), app.getJobTitle(), app.getId())
                .isEmpty();
        return toResponse(app, hasDuplicate);
    }

    @Transactional
    public ApplicationResponse updateStatus(Long userId, Long applicationId, StatusUpdateRequest req) {
        JobApplication app = requireOwnedApplication(userId, applicationId);
        ApplicationStatus previous = app.getStatus();
        ApplicationStatus next = req.status();

        if (req.dateApplied() != null) {
            app.setDateApplied(req.dateApplied());
        } else if (next != ApplicationStatus.SAVED && app.getDateApplied() == null) {
            app.setDateApplied(LocalDate.now(ZoneOffset.UTC));
        }

        app.setStatus(next);
        app = applicationRepository.save(app);

        if (previous != next) {
            recordStatusChange(app, app.getUser(), previous, next,
                    req.note() != null && !req.note().isBlank() ? req.note().trim() : null);
        }

        return toResponse(app, false);
    }

    @Transactional
    public void delete(Long userId, Long applicationId) {
        JobApplication app = requireOwnedApplication(userId, applicationId);
        applicationRepository.delete(app);
    }

    @Transactional(readOnly = true)
    public List<StatusHistoryResponse> getHistory(Long userId, Long applicationId) {
        requireOwnedApplication(userId, applicationId);
        return statusHistoryRepository.findByApplicationIdAndUserIdOrderByChangedAtAsc(applicationId, userId)
                .stream()
                .map(h -> new StatusHistoryResponse(
                        h.getId(),
                        h.getApplication().getId(),
                        h.getFromStatus(),
                        h.getToStatus(),
                        h.getNote(),
                        h.getChangedAt()
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public DuplicateCheckResponse checkDuplicate(Long userId, String companyName, String jobTitle, Long excludeId) {
        if (companyName == null || companyName.isBlank() || jobTitle == null || jobTitle.isBlank()) {
            return new DuplicateCheckResponse(false, List.of());
        }
        List<DuplicateMatch> matches = applicationRepository
                .findPotentialDuplicates(userId, companyName, jobTitle, excludeId)
                .stream()
                .map(a -> new DuplicateMatch(a.getId(), a.getCompanyName(), a.getJobTitle(), a.getStatus(), a.getDateSaved()))
                .toList();
        return new DuplicateCheckResponse(!matches.isEmpty(), matches);
    }

    @Transactional(readOnly = true)
    public String exportCsv(
            Long userId,
            String query,
            ApplicationStatus status,
            Priority priority,
            String source,
            WorkMode workMode,
            LocalDate dateFrom,
            LocalDate dateTo) {
        Specification<JobApplication> spec = buildSpec(userId, query, status, priority, source, workMode, dateFrom, dateTo);
        List<JobApplication> apps = applicationRepository.findAll(spec, Sort.by(Sort.Direction.DESC, "updatedAt"));

        StringBuilder sb = new StringBuilder();
        sb.append("Company,Job Title,Location,Work Mode,Employment Type,Status,Priority,Salary Min,Salary Max,Currency,Pay Period,Source,Date Saved,Date Applied,Job URL,Required Skills\n");
        for (JobApplication a : apps) {
            String skills = a.getSkills().stream().map(ApplicationSkill::getSkillName).sorted().reduce((x, y) -> x + "; " + y).orElse("");
            sb.append(csvCell(a.getCompanyName())).append(',')
                    .append(csvCell(a.getJobTitle())).append(',')
                    .append(csvCell(a.getJobLocation())).append(',')
                    .append(csvCell(a.getWorkMode().name())).append(',')
                    .append(csvCell(a.getEmploymentType().name())).append(',')
                    .append(csvCell(a.getStatus().name())).append(',')
                    .append(csvCell(a.getPriority().name())).append(',')
                    .append(csvCell(a.getSalaryMin() != null ? a.getSalaryMin().toPlainString() : "")).append(',')
                    .append(csvCell(a.getSalaryMax() != null ? a.getSalaryMax().toPlainString() : "")).append(',')
                    .append(csvCell(a.getSalaryCurrency())).append(',')
                    .append(csvCell(a.getPayPeriod().name())).append(',')
                    .append(csvCell(a.getApplicationSource())).append(',')
                    .append(csvCell(a.getDateSaved() != null ? a.getDateSaved().toString() : "")).append(',')
                    .append(csvCell(a.getDateApplied() != null ? a.getDateApplied().toString() : "")).append(',')
                    .append(csvCell(a.getJobPostingUrl())).append(',')
                    .append(csvCell(skills)).append('\n');
        }
        return sb.toString();
    }

    // --- Notes ---

    @Transactional(readOnly = true)
    public List<NoteResponse> listNotes(Long userId, Long applicationId) {
        requireOwnedApplication(userId, applicationId);
        return noteRepository.findByApplicationIdAndUserIdOrderByCreatedAtDesc(applicationId, userId)
                .stream()
                .map(this::toNoteResponse)
                .toList();
    }

    @Transactional
    public NoteResponse createNote(Long userId, Long applicationId, NoteRequest req) {
        JobApplication app = requireOwnedApplication(userId, applicationId);
        ApplicationNote note = new ApplicationNote();
        note.setApplication(app);
        note.setUser(app.getUser());
        note.setTitle(req.title() != null ? req.title().trim() : null);
        note.setContent(req.content().trim());
        note = noteRepository.save(note);
        return toNoteResponse(note);
    }

    @Transactional
    public NoteResponse updateNote(Long userId, Long noteId, NoteRequest req) {
        ApplicationNote note = noteRepository.findByIdAndUserId(noteId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Note not found."));
        note.setTitle(req.title() != null ? req.title().trim() : null);
        note.setContent(req.content().trim());
        note = noteRepository.save(note);
        return toNoteResponse(note);
    }

    @Transactional
    public void deleteNote(Long userId, Long noteId) {
        ApplicationNote note = noteRepository.findByIdAndUserId(noteId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Note not found."));
        noteRepository.delete(note);
    }

    // --- Helpers ---

    public JobApplication requireOwnedApplication(Long userId, Long applicationId) {
        return applicationRepository.findByIdAndUserId(applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found."));
    }

    public static String csvCell(String raw) {
        if (raw == null) {
            return "";
        }
        String sanitized = raw;
        if (!sanitized.isEmpty()) {
            char first = sanitized.charAt(0);
            String ltrimmed = sanitized.stripLeading();
            char firstNonSpace = ltrimmed.isEmpty() ? '\0' : ltrimmed.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@'
                    || first == '\t' || first == '\r' || first == '\n'
                    || firstNonSpace == '=' || firstNonSpace == '+' || firstNonSpace == '-' || firstNonSpace == '@') {
                sanitized = "'" + sanitized;
            }
        }
        boolean needsQuotes = sanitized.contains(",") || sanitized.contains("\"")
                || sanitized.contains("\n") || sanitized.contains("\r");
        if (needsQuotes) {
            return "\"" + sanitized.replace("\"", "\"\"") + "\"";
        }
        return sanitized;
    }

    private void recordStatusChange(JobApplication app, User user, ApplicationStatus from, ApplicationStatus to, String note) {
        StatusHistory history = new StatusHistory();
        history.setApplication(app);
        history.setUser(user);
        history.setFromStatus(from);
        history.setToStatus(to);
        history.setNote(note);
        statusHistoryRepository.save(history);
    }

    private void validateApplicationRequest(ApplicationRequest req) {
        BigDecimal min = req.salaryMin();
        BigDecimal max = req.salaryMax();
        if (min != null && max != null && min.compareTo(max) > 0) {
            throw new BadRequestException("INVALID_SALARY_RANGE",
                    "Minimum salary cannot be greater than maximum salary.");
        }
        if (req.jobPostingUrl() != null && !req.jobPostingUrl().isBlank()) {
            validateHttpUrl(req.jobPostingUrl().trim());
        }
    }

    private void validateHttpUrl(String url) {
        try {
            URI uri = URI.create(url);
            String scheme = uri.getScheme();
            if (scheme == null || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https")) || uri.getHost() == null) {
                throw new BadRequestException("INVALID_URL", "Job posting URL must be a valid http or https URL.");
            }
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("INVALID_URL", "Job posting URL must be a valid http or https URL.");
        }
    }

    private void applyRequestFields(JobApplication app, ApplicationRequest req, boolean isCreate) {
        app.setCompanyName(req.companyName().trim());
        app.setJobTitle(req.jobTitle().trim());
        app.setJobLocation(trimOrNull(req.jobLocation()));
        app.setWorkMode(req.workMode() != null ? req.workMode() : WorkMode.REMOTE);
        app.setEmploymentType(req.employmentType() != null ? req.employmentType() : EmploymentType.FULL_TIME);
        app.setExperienceRequired(trimOrNull(req.experienceRequired()));
        app.setSalaryMin(req.salaryMin());
        app.setSalaryMax(req.salaryMax());
        app.setSalaryCurrency(req.salaryCurrency() != null && !req.salaryCurrency().isBlank()
                ? req.salaryCurrency().trim().toUpperCase(Locale.ROOT)
                : "USD");
        app.setPayPeriod(req.payPeriod() != null ? req.payPeriod() : PayPeriod.ANNUAL);
        app.setApplicationSource(trimOrNull(req.applicationSource()));
        app.setJobPostingUrl(trimOrNull(req.jobPostingUrl()));
        app.setStatus(req.status() != null ? req.status() : (isCreate ? ApplicationStatus.SAVED : app.getStatus()));
        app.setPriority(req.priority() != null ? req.priority() : Priority.MEDIUM);
        app.setJobDescription(trimOrNull(req.jobDescription()));

        if (req.dateSaved() != null) {
            app.setDateSaved(req.dateSaved());
        } else if (isCreate) {
            app.setDateSaved(LocalDate.now(ZoneOffset.UTC));
        }

        if (req.dateApplied() != null) {
            app.setDateApplied(req.dateApplied());
        } else if (app.getStatus() == ApplicationStatus.SAVED) {
            app.setDateApplied(null);
        } else if (app.getDateApplied() == null) {
            app.setDateApplied(LocalDate.now(ZoneOffset.UTC));
        }

        if (req.requiredSkills() != null) {
            Map<String, String> desiredByLower = new LinkedHashMap<>();
            for (String s : req.requiredSkills()) {
                if (s != null && !s.isBlank()) {
                    String trimmed = s.trim();
                    desiredByLower.putIfAbsent(trimmed.toLowerCase(Locale.ROOT), trimmed);
                }
            }
            // Diff in place to avoid Hibernate insert-before-delete unique constraint violations
            app.getSkills().removeIf(existing ->
                    !desiredByLower.containsKey(existing.getSkillName().toLowerCase(Locale.ROOT)));
            Set<String> keptLower = new HashSet<>();
            for (ApplicationSkill existing : app.getSkills()) {
                keptLower.add(existing.getSkillName().toLowerCase(Locale.ROOT));
            }
            for (Map.Entry<String, String> entry : desiredByLower.entrySet()) {
                if (!keptLower.contains(entry.getKey())) {
                    app.getSkills().add(new ApplicationSkill(app, entry.getValue()));
                }
            }
        }
    }

    private Specification<JobApplication> buildSpec(
            Long userId,
            String query,
            ApplicationStatus status,
            Priority priority,
            String source,
            WorkMode workMode,
            LocalDate dateFrom,
            LocalDate dateTo) {
        return (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("user").get("id"), userId));

            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                Subquery<Long> skillSubquery = cq.subquery(Long.class);
                Root<ApplicationSkill> skillRoot = skillSubquery.from(ApplicationSkill.class);
                skillSubquery.select(cb.literal(1L))
                        .where(
                                cb.equal(skillRoot.get("application"), root),
                                cb.like(cb.lower(skillRoot.get("skillName")), pattern)
                        );
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("companyName")), pattern),
                        cb.like(cb.lower(root.get("jobTitle")), pattern),
                        cb.like(cb.lower(root.get("jobLocation")), pattern),
                        cb.exists(skillSubquery)
                ));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (priority != null) {
                predicates.add(cb.equal(root.get("priority"), priority));
            }
            if (source != null && !source.isBlank()) {
                predicates.add(cb.equal(cb.lower(root.get("applicationSource")), source.trim().toLowerCase(Locale.ROOT)));
            }
            if (workMode != null) {
                predicates.add(cb.equal(root.get("workMode"), workMode));
            }
            if (dateFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(
                        cb.coalesce(root.get("dateApplied"), root.get("dateSaved")), dateFrom));
            }
            if (dateTo != null) {
                predicates.add(cb.lessThanOrEqualTo(
                        cb.coalesce(root.get("dateApplied"), root.get("dateSaved")), dateTo));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    public ApplicationResponse toResponse(JobApplication app, boolean potentialDuplicate) {
        List<String> skills = app.getSkills().stream()
                .map(ApplicationSkill::getSkillName)
                .toList();
        return new ApplicationResponse(
                app.getId(),
                app.getCompanyName(),
                app.getJobTitle(),
                app.getJobLocation(),
                app.getWorkMode(),
                app.getEmploymentType(),
                app.getExperienceRequired(),
                app.getSalaryMin(),
                app.getSalaryMax(),
                app.getSalaryCurrency(),
                app.getPayPeriod(),
                app.getApplicationSource(),
                app.getJobPostingUrl(),
                app.getDateSaved(),
                app.getDateApplied(),
                app.getStatus(),
                app.getPriority(),
                app.getJobDescription(),
                skills,
                app.getVersion(),
                app.getCreatedAt(),
                app.getUpdatedAt(),
                potentialDuplicate
        );
    }

    private NoteResponse toNoteResponse(ApplicationNote note) {
        return new NoteResponse(
                note.getId(),
                note.getApplication().getId(),
                note.getTitle(),
                note.getContent(),
                note.getCreatedAt(),
                note.getUpdatedAt()
        );
    }

    private String trimOrNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}
