package com.jobsprint.entity;

import com.jobsprint.entity.enums.ThemePreference;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "user_preferences")
public class UserPreferences {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ThemePreference theme = ThemePreference.SYSTEM;

    @Column(name = "email_reminders_enabled", nullable = false)
    private boolean emailRemindersEnabled = true;

    @Column(name = "in_app_reminders_enabled", nullable = false)
    private boolean inAppRemindersEnabled = true;

    @Column(name = "interview_reminder_hours_before", nullable = false)
    private int interviewReminderHoursBefore = 24;

    @Column(name = "follow_up_reminder_hours_before", nullable = false)
    private int followUpReminderHoursBefore = 24;

    @Column(name = "weekly_digest_enabled", nullable = false)
    private boolean weeklyDigestEnabled = false;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    void touch() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public ThemePreference getTheme() { return theme; }
    public void setTheme(ThemePreference theme) { this.theme = theme; }
    public boolean isEmailRemindersEnabled() { return emailRemindersEnabled; }
    public void setEmailRemindersEnabled(boolean emailRemindersEnabled) { this.emailRemindersEnabled = emailRemindersEnabled; }
    public boolean isInAppRemindersEnabled() { return inAppRemindersEnabled; }
    public void setInAppRemindersEnabled(boolean inAppRemindersEnabled) { this.inAppRemindersEnabled = inAppRemindersEnabled; }
    public int getInterviewReminderHoursBefore() { return interviewReminderHoursBefore; }
    public void setInterviewReminderHoursBefore(int interviewReminderHoursBefore) { this.interviewReminderHoursBefore = interviewReminderHoursBefore; }
    public int getFollowUpReminderHoursBefore() { return followUpReminderHoursBefore; }
    public void setFollowUpReminderHoursBefore(int followUpReminderHoursBefore) { this.followUpReminderHoursBefore = followUpReminderHoursBefore; }
    public boolean isWeeklyDigestEnabled() { return weeklyDigestEnabled; }
    public void setWeeklyDigestEnabled(boolean weeklyDigestEnabled) { this.weeklyDigestEnabled = weeklyDigestEnabled; }
    public Instant getUpdatedAt() { return updatedAt; }
}
