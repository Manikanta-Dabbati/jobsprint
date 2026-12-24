package com.jobsprint.service;

import com.jobsprint.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final AppProperties properties;

    public EmailService(ObjectProvider<JavaMailSender> mailSenderProvider, AppProperties properties) {
        this.mailSenderProvider = mailSenderProvider;
        this.properties = properties;
    }

    public boolean sendEmail(String to, String subject, String body) {
        if (!properties.getMail().isEnabled()) {
            log.info("Email delivery disabled (jobsprint.mail.enabled=false). Skipped email subject='{}' to='{}'",
                    subject, redactEmail(to));
            return false;
        }
        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (sender == null) {
            log.warn("JavaMailSender bean unavailable. Could not send email subject='{}'", subject);
            return false;
        }
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(properties.getMail().getFrom());
        message.setTo(to);
        message.setSubject(subject);
        message.setText(body);
        sender.send(message);
        log.info("Dispatched email subject='{}' to='{}'", subject, redactEmail(to));
        return true;
    }

    public void sendVerificationEmail(String to, String fullName, String token) {
        String verifyUrl = properties.getAppBaseUrl() + "/verify-email?token=" + token;
        String body = "Hi " + fullName + ",\n\n"
                + "Welcome to JobSprint! Please verify your email address by visiting the link below:\n\n"
                + verifyUrl + "\n\n"
                + "This link expires in 24 hours and can only be used once.\n\n"
                + "If you did not create a JobSprint account, you can safely ignore this message.\n\n"
                + "— The JobSprint Team";
        try {
            sendEmail(to, "Verify your JobSprint email address", body);
        } catch (Exception ex) {
            log.error("Failed to send verification email to {}: {}", redactEmail(to), ex.getMessage());
        }
    }

    public void sendPasswordResetEmail(String to, String fullName, String token) {
        String resetUrl = properties.getAppBaseUrl() + "/reset-password?token=" + token;
        String body = "Hi " + fullName + ",\n\n"
                + "We received a request to reset your JobSprint password. Use the link below to set a new password:\n\n"
                + resetUrl + "\n\n"
                + "This link expires in 1 hour and can only be used once.\n\n"
                + "If you did not request a password reset, you can safely ignore this email.\n\n"
                + "— The JobSprint Team";
        try {
            sendEmail(to, "Reset your JobSprint password", body);
        } catch (Exception ex) {
            log.error("Failed to send password reset email to {}: {}", redactEmail(to), ex.getMessage());
        }
    }

    private String redactEmail(String email) {
        if (email == null || !email.contains("@")) {
            return "***";
        }
        int at = email.indexOf('@');
        return (at > 1 ? email.substring(0, 1) : "") + "***" + email.substring(at);
    }
}
