package com.jobsprint.scheduler;

import com.jobsprint.entity.FollowUp;
import com.jobsprint.entity.Interview;
import com.jobsprint.entity.Notification;
import com.jobsprint.entity.NotificationDelivery;
import com.jobsprint.entity.User;
import com.jobsprint.entity.UserPreferences;
import com.jobsprint.entity.enums.DeliveryChannel;
import com.jobsprint.entity.enums.DeliveryStatus;
import com.jobsprint.entity.enums.InterviewStatus;
import com.jobsprint.entity.enums.NotificationType;
import com.jobsprint.repository.FollowUpRepository;
import com.jobsprint.repository.InterviewRepository;
import com.jobsprint.repository.NotificationDeliveryRepository;
import com.jobsprint.repository.NotificationRepository;
import com.jobsprint.repository.UserPreferencesRepository;
import com.jobsprint.service.EmailService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Component
public class ReminderScheduler {

    private static final Logger log = LoggerFactory.getLogger(ReminderScheduler.class);
    private static final DateTimeFormatter READABLE_FMT = DateTimeFormatter.ofPattern("MMM d, yyyy 'at' h:mm a z");

    private final FollowUpRepository followUpRepository;
    private final InterviewRepository interviewRepository;
    private final UserPreferencesRepository preferencesRepository;
    private final NotificationRepository notificationRepository;
    private final NotificationDeliveryRepository deliveryRepository;
    private final EmailService emailService;

    public ReminderScheduler(
            FollowUpRepository followUpRepository,
            InterviewRepository interviewRepository,
            UserPreferencesRepository preferencesRepository,
            NotificationRepository notificationRepository,
            NotificationDeliveryRepository deliveryRepository,
            EmailService emailService) {
        this.followUpRepository = followUpRepository;
        this.interviewRepository = interviewRepository;
        this.preferencesRepository = preferencesRepository;
        this.notificationRepository = notificationRepository;
        this.deliveryRepository = deliveryRepository;
        this.emailService = emailService;
    }

    @Scheduled(cron = "${jobsprint.scheduler.reminder-cron:0 */15 * * * *}")
    @Transactional
    public int processReminders() {
        Instant now = Instant.now();
        int created = 0;
        created += processFollowUpReminders(now);
        created += processInterviewReminders(now);
        if (created > 0) {
            log.info("ReminderScheduler dispatched {} new reminders", created);
        }
        return created;
    }

    private int processFollowUpReminders(Instant now) {
        int count = 0;
        // Fetch all incomplete follow-ups due within the next 7 days (max preference window is 168h) or overdue
        List<FollowUp> candidates = followUpRepository.findPendingDueBefore(now.plus(7, ChronoUnit.DAYS));
        for (FollowUp f : candidates) {
            User user = f.getUser();
            UserPreferences prefs = preferencesRepository.findByUserId(user.getId()).orElse(null);
            int hoursBefore = prefs != null ? prefs.getFollowUpReminderHoursBefore() : 24;
            if (f.getDueAt().isAfter(now.plus(hoursBefore, ChronoUnit.HOURS))) {
                continue;
            }

            String baseKey = "FOLLOW_UP:" + f.getId() + ":" + f.getDueAt().getEpochSecond();
            boolean isOverdue = f.getDueAt().isBefore(now);
            String title = (isOverdue ? "Overdue follow-up: " : "Follow-up due soon: ")
                    + f.getApplication().getCompanyName();
            String formattedDate = formatInZone(f.getDueAt(), user.getTimeZone());
            String message = String.format("Follow up on %s (%s). Scheduled for %s.%s",
                    f.getApplication().getJobTitle(),
                    f.getApplication().getCompanyName(),
                    formattedDate,
                    f.getNotes() != null ? " Notes: " + f.getNotes() : "");

            if (dispatchReminder(user, prefs, NotificationType.FOLLOW_UP_REMINDER, title, message,
                    "FOLLOW_UP", f.getId(), baseKey)) {
                count++;
            }
        }
        return count;
    }

    private int processInterviewReminders(Instant now) {
        int count = 0;
        List<Interview> candidates = interviewRepository.findDueForReminder(
                List.of(InterviewStatus.SCHEDULED, InterviewStatus.RESCHEDULED),
                now,
                now.plus(7, ChronoUnit.DAYS)
        );
        for (Interview i : candidates) {
            User user = i.getUser();
            UserPreferences prefs = preferencesRepository.findByUserId(user.getId()).orElse(null);
            int hoursBefore = prefs != null ? prefs.getInterviewReminderHoursBefore() : 24;
            if (i.getScheduledAt().isAfter(now.plus(hoursBefore, ChronoUnit.HOURS))) {
                continue;
            }

            String baseKey = "INTERVIEW:" + i.getId() + ":" + i.getScheduledAt().getEpochSecond();
            String title = "Upcoming interview: " + i.getApplication().getCompanyName() + " — " + i.getRoundName();
            String formattedDate = formatInZone(i.getScheduledAt(), i.getTimeZone());
            String message = String.format("Round %d (%s) for %s at %s is scheduled for %s.",
                    i.getRoundNumber(),
                    i.getRoundName(),
                    i.getApplication().getJobTitle(),
                    i.getApplication().getCompanyName(),
                    formattedDate);

            if (dispatchReminder(user, prefs, NotificationType.INTERVIEW_REMINDER, title, message,
                    "INTERVIEW", i.getId(), baseKey)) {
                count++;
            }
        }
        return count;
    }

    private boolean dispatchReminder(
            User user,
            UserPreferences prefs,
            NotificationType type,
            String title,
            String message,
            String entityType,
            Long entityId,
            String baseDedupeKey) {
        boolean inAppEnabled = prefs == null || prefs.isInAppRemindersEnabled();
        boolean emailEnabled = prefs == null || prefs.isEmailRemindersEnabled();

        Notification savedNotification = null;
        boolean createdAny = false;

        if (inAppEnabled && !notificationRepository.existsByDedupeKey(baseDedupeKey)) {
            Notification n = new Notification();
            n.setUser(user);
            n.setType(type);
            n.setTitle(title);
            n.setMessage(message);
            n.setRelatedEntityType(entityType);
            n.setRelatedEntityId(entityId);
            n.setDedupeKey(baseDedupeKey);
            savedNotification = notificationRepository.save(n);

            recordDelivery(savedNotification, user, DeliveryChannel.IN_APP, baseDedupeKey + ":IN_APP",
                    user.getEmail(), DeliveryStatus.SENT, null);
            createdAny = true;
        }

        String emailDedupeKey = baseDedupeKey + ":EMAIL";
        if (emailEnabled && !deliveryRepository.existsByDedupeKey(emailDedupeKey)) {
            try {
                boolean dispatched = emailService.sendEmail(user.getEmail(), "[JobSprint] " + title, message);
                recordDelivery(savedNotification, user, DeliveryChannel.EMAIL, emailDedupeKey,
                        user.getEmail(), dispatched ? DeliveryStatus.SENT : DeliveryStatus.SKIPPED,
                        dispatched ? null : "Email delivery disabled in current environment");
            } catch (Exception ex) {
                recordDelivery(savedNotification, user, DeliveryChannel.EMAIL, emailDedupeKey,
                        user.getEmail(), DeliveryStatus.FAILED,
                        ex.getMessage() != null && ex.getMessage().length() > 490
                                ? ex.getMessage().substring(0, 490) : ex.getMessage());
            }
        }

        return createdAny;
    }

    private void recordDelivery(
            Notification notification,
            User user,
            DeliveryChannel channel,
            String dedupeKey,
            String recipient,
            DeliveryStatus status,
            String errorMessage) {
        if (deliveryRepository.existsByDedupeKey(dedupeKey)) {
            return;
        }
        NotificationDelivery delivery = new NotificationDelivery();
        delivery.setNotification(notification);
        delivery.setUser(user);
        delivery.setChannel(channel);
        delivery.setDedupeKey(dedupeKey);
        delivery.setRecipient(recipient);
        delivery.setStatus(status);
        delivery.setErrorMessage(errorMessage);
        deliveryRepository.save(delivery);
    }

    private String formatInZone(Instant instant, String tz) {
        try {
            ZoneId zone = ZoneId.of(tz != null ? tz : "UTC");
            return READABLE_FMT.format(instant.atZone(zone));
        } catch (Exception ex) {
            return READABLE_FMT.format(instant.atZone(ZoneId.of("UTC")));
        }
    }
}
