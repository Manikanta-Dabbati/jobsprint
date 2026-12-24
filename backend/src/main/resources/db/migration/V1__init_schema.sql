-- JobSprint Initial Schema (MySQL 8)
-- All timestamps are stored in UTC. Money values use DECIMAL(12,2).

CREATE TABLE users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    avatar_path VARCHAR(512) NULL,
    preferred_work_modes VARCHAR(100) NULL,
    expected_salary DECIMAL(12, 2) NULL,
    expected_salary_currency VARCHAR(10) NOT NULL DEFAULT 'USD',
    time_zone VARCHAR(64) NOT NULL DEFAULT 'UTC',
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uq_users_email UNIQUE (email)
);

CREATE TABLE refresh_sessions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    family_id VARCHAR(64) NOT NULL,
    expires_at TIMESTAMP(6) NOT NULL,
    revoked_at TIMESTAMP(6) NULL,
    replaced_by_hash VARCHAR(64) NULL,
    user_agent VARCHAR(512) NULL,
    ip_address VARCHAR(64) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uq_refresh_sessions_token_hash UNIQUE (token_hash),
    CONSTRAINT fk_refresh_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_refresh_sessions_user_id ON refresh_sessions (user_id);
CREATE INDEX idx_refresh_sessions_family_id ON refresh_sessions (family_id);
CREATE INDEX idx_refresh_sessions_expires_at ON refresh_sessions (expires_at);

CREATE TABLE email_verification_tokens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMP(6) NOT NULL,
    used_at TIMESTAMP(6) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uq_email_verification_token_hash UNIQUE (token_hash),
    CONSTRAINT fk_email_verification_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_email_verification_user_id ON email_verification_tokens (user_id);

CREATE TABLE password_reset_tokens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMP(6) NOT NULL,
    used_at TIMESTAMP(6) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uq_password_reset_token_hash UNIQUE (token_hash),
    CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_password_reset_user_id ON password_reset_tokens (user_id);

CREATE TABLE user_preferences (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    theme VARCHAR(20) NOT NULL DEFAULT 'SYSTEM',
    email_reminders_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    in_app_reminders_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    interview_reminder_hours_before INT NOT NULL DEFAULT 24,
    follow_up_reminder_hours_before INT NOT NULL DEFAULT 24,
    weekly_digest_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uq_user_preferences_user UNIQUE (user_id),
    CONSTRAINT fk_user_preferences_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE user_skills (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    skill_name VARCHAR(100) NOT NULL,
    CONSTRAINT uq_user_skills_user_skill UNIQUE (user_id, skill_name),
    CONSTRAINT fk_user_skills_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_user_skills_user_id ON user_skills (user_id);

CREATE TABLE user_target_roles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    role_name VARCHAR(120) NOT NULL,
    CONSTRAINT uq_user_target_roles_user_role UNIQUE (user_id, role_name),
    CONSTRAINT fk_user_target_roles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_user_target_roles_user_id ON user_target_roles (user_id);

CREATE TABLE user_preferred_locations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    location_name VARCHAR(120) NOT NULL,
    CONSTRAINT uq_user_preferred_locations_user_loc UNIQUE (user_id, location_name),
    CONSTRAINT fk_user_preferred_locations_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_user_preferred_locations_user_id ON user_preferred_locations (user_id);

CREATE TABLE job_applications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    company_name VARCHAR(160) NOT NULL,
    job_title VARCHAR(160) NOT NULL,
    job_location VARCHAR(160) NULL,
    work_mode VARCHAR(20) NOT NULL DEFAULT 'REMOTE',
    employment_type VARCHAR(20) NOT NULL DEFAULT 'FULL_TIME',
    experience_required VARCHAR(80) NULL,
    salary_min DECIMAL(12, 2) NULL,
    salary_max DECIMAL(12, 2) NULL,
    salary_currency VARCHAR(10) NOT NULL DEFAULT 'USD',
    pay_period VARCHAR(20) NOT NULL DEFAULT 'ANNUAL',
    application_source VARCHAR(100) NULL,
    job_posting_url VARCHAR(1000) NULL,
    date_saved DATE NOT NULL,
    date_applied DATE NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'SAVED',
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    job_description TEXT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_job_applications_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_job_applications_user_status ON job_applications (user_id, status);
CREATE INDEX idx_job_applications_user_date_applied ON job_applications (user_id, date_applied);
CREATE INDEX idx_job_applications_user_date_saved ON job_applications (user_id, date_saved);
CREATE INDEX idx_job_applications_user_priority ON job_applications (user_id, priority);
CREATE INDEX idx_job_applications_user_company ON job_applications (user_id, company_name);

CREATE TABLE application_skills (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    application_id BIGINT NOT NULL,
    skill_name VARCHAR(100) NOT NULL,
    CONSTRAINT uq_application_skills_app_skill UNIQUE (application_id, skill_name),
    CONSTRAINT fk_application_skills_app FOREIGN KEY (application_id) REFERENCES job_applications (id) ON DELETE CASCADE
);
CREATE INDEX idx_application_skills_app_id ON application_skills (application_id);
CREATE INDEX idx_application_skills_name ON application_skills (skill_name);

CREATE TABLE application_notes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    application_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    title VARCHAR(160) NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_application_notes_app FOREIGN KEY (application_id) REFERENCES job_applications (id) ON DELETE CASCADE,
    CONSTRAINT fk_application_notes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_application_notes_app_id ON application_notes (application_id);
CREATE INDEX idx_application_notes_user_id ON application_notes (user_id);

CREATE TABLE status_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    application_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    from_status VARCHAR(30) NULL,
    to_status VARCHAR(30) NOT NULL,
    note VARCHAR(500) NULL,
    changed_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_status_history_app FOREIGN KEY (application_id) REFERENCES job_applications (id) ON DELETE CASCADE,
    CONSTRAINT fk_status_history_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_status_history_app_changed ON status_history (application_id, changed_at);
CREATE INDEX idx_status_history_user_to_status ON status_history (user_id, to_status, changed_at);

CREATE TABLE interviews (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    application_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    round_name VARCHAR(150) NOT NULL,
    round_number INT NOT NULL DEFAULT 1,
    interview_type VARCHAR(40) NOT NULL DEFAULT 'TECHNICAL',
    scheduled_at TIMESTAMP(6) NOT NULL,
    time_zone VARCHAR(64) NOT NULL DEFAULT 'UTC',
    mode VARCHAR(20) NOT NULL DEFAULT 'ONLINE',
    meeting_url_or_location VARCHAR(500) NULL,
    interviewer_name VARCHAR(160) NULL,
    preparation_notes TEXT NULL,
    outcome TEXT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED',
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_interviews_app FOREIGN KEY (application_id) REFERENCES job_applications (id) ON DELETE CASCADE,
    CONSTRAINT fk_interviews_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_interviews_user_scheduled ON interviews (user_id, scheduled_at);
CREATE INDEX idx_interviews_app_id ON interviews (application_id);
CREATE INDEX idx_interviews_status_scheduled ON interviews (status, scheduled_at);

CREATE TABLE interview_checklist_items (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    interview_id BIGINT NOT NULL,
    label VARCHAR(255) NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INT NOT NULL DEFAULT 0,
    CONSTRAINT fk_interview_checklist_interview FOREIGN KEY (interview_id) REFERENCES interviews (id) ON DELETE CASCADE
);
CREATE INDEX idx_interview_checklist_interview_id ON interview_checklist_items (interview_id);

CREATE TABLE follow_ups (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    application_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    due_at TIMESTAMP(6) NOT NULL,
    notes TEXT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at TIMESTAMP(6) NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_follow_ups_app FOREIGN KEY (application_id) REFERENCES job_applications (id) ON DELETE CASCADE,
    CONSTRAINT fk_follow_ups_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_follow_ups_user_due ON follow_ups (user_id, completed, due_at);
CREATE INDEX idx_follow_ups_app_id ON follow_ups (application_id);

CREATE TABLE notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    type VARCHAR(40) NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    related_entity_type VARCHAR(40) NULL,
    related_entity_id BIGINT NULL,
    dedupe_key VARCHAR(255) NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMP(6) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uq_notifications_dedupe_key UNIQUE (dedupe_key),
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_notifications_user_read_created ON notifications (user_id, is_read, created_at);

CREATE TABLE notification_deliveries (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    notification_id BIGINT NULL,
    user_id BIGINT NOT NULL,
    channel VARCHAR(20) NOT NULL,
    dedupe_key VARCHAR(255) NOT NULL,
    recipient VARCHAR(255) NULL,
    status VARCHAR(20) NOT NULL,
    error_message VARCHAR(500) NULL,
    sent_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uq_notification_deliveries_dedupe UNIQUE (dedupe_key),
    CONSTRAINT fk_notification_deliveries_notification FOREIGN KEY (notification_id) REFERENCES notifications (id) ON DELETE SET NULL,
    CONSTRAINT fk_notification_deliveries_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_notification_deliveries_user_sent ON notification_deliveries (user_id, sent_at);
