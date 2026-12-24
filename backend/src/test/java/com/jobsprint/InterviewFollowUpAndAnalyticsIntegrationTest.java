package com.jobsprint;

import com.jobsprint.repository.JobApplicationRepository;
import com.jobsprint.repository.UserRepository;
import com.jobsprint.scheduler.ReminderScheduler;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class InterviewFollowUpAndAnalyticsIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private ReminderScheduler reminderScheduler;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JobApplicationRepository applicationRepository;

    @Test
    void interviewsFollowUpsReminderDeduplicationAnalyticsAndAccountDeletion() throws Exception {
        AuthSession session = registerUser("Analytics User", "analytics-" + UUID.randomUUID() + "@example.test", "Password123!");

        // 1. Zero-data analytics and dashboard return safely without errors
        mockMvc.perform(get("/api/v1/dashboard/summary").cookie(session.cookies()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalApplications").value(0));

        mockMvc.perform(get("/api/v1/analytics/conversion").cookie(session.cookies()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.submittedCount").value(0))
                .andExpect(jsonPath("$.interviewConversionRate").value(0.0));

        // 2. Create two applications: one SAVED (excluded from funnel denominator) and one APPLIED
        mockMvc.perform(withAuth(post("/api/v1/applications"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyName", "Draft Co",
                                "jobTitle", "Draft Role",
                                "status", "SAVED"))))
                .andExpect(status().isCreated());

        MvcResult appRes = mockMvc.perform(withAuth(post("/api/v1/applications"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyName", "CloudScale",
                                "jobTitle", "Staff Engineer",
                                "applicationSource", "Referral",
                                "workMode", "HYBRID",
                                "status", "APPLIED"))))
                .andExpect(status().isCreated())
                .andReturn();
        long appId = objectMapper.readTree(appRes.getResponse().getContentAsString()).get("id").asLong();

        // 3. Schedule interview with explicit IANA time zone and checklist
        Instant interviewTime = Instant.now().plus(4, ChronoUnit.HOURS).truncatedTo(ChronoUnit.SECONDS);
        MvcResult intRes = mockMvc.perform(withAuth(post("/api/v1/applications/" + appId + "/interviews"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "roundName", "Architecture Review",
                                "roundNumber", 1,
                                "interviewType", "SYSTEM_DESIGN",
                                "scheduledAt", interviewTime.toString(),
                                "timeZone", "Asia/Kolkata",
                                "mode", "ONLINE",
                                "meetingUrlOrLocation", "https://meet.example.test/arch",
                                "interviewerName", "Samira Patel",
                                "checklistItems", List.of(Map.of("label", "Prepare diagrams", "completed", false))
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.timeZone").value("Asia/Kolkata"))
                .andReturn();
        long interviewId = objectMapper.readTree(intRes.getResponse().getContentAsString()).get("id").asLong();

        // Confirm scheduling/editing interview does NOT silently mutate application status
        mockMvc.perform(get("/api/v1/applications/" + appId).cookie(session.cookies()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPLIED"));

        // Invalid time zone is rejected
        mockMvc.perform(withAuth(put("/api/v1/interviews/" + interviewId), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "roundName", "Architecture Review",
                                "scheduledAt", interviewTime.toString(),
                                "timeZone", "Not/A_Zone"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_TIME_ZONE"));

        // 4. Create follow-up due in 2 hours and test ReminderScheduler idempotency
        Instant dueAt = Instant.now().plus(2, ChronoUnit.HOURS).truncatedTo(ChronoUnit.SECONDS);
        MvcResult fuRes = mockMvc.perform(withAuth(post("/api/v1/applications/" + appId + "/follow-ups"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "dueAt", dueAt.toString(),
                                "notes", "Send portfolio link"))))
                .andExpect(status().isCreated())
                .andReturn();
        long followUpId = objectMapper.readTree(fuRes.getResponse().getContentAsString()).get("id").asLong();

        int firstRun = reminderScheduler.processReminders();
        int secondRun = reminderScheduler.processReminders();
        assertThat(firstRun).isGreaterThanOrEqualTo(2); // interview + follow-up
        assertThat(secondRun).isZero(); // strictly idempotent, no duplicates

        mockMvc.perform(get("/api/v1/notifications").cookie(session.cookies()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(2));

        mockMvc.perform(withAuth(post("/api/v1/notifications/read-all"), session))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/notifications").cookie(session.cookies()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));

        // 5. Complete follow-up and verify completedAt is recorded
        mockMvc.perform(withAuth(patch("/api/v1/follow-ups/" + followUpId), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("completed", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed").value(true))
                .andExpect(jsonPath("$.completedAt").isNotEmpty());

        // 6. Verify Analytics conversion excludes SAVED draft from denominator
        mockMvc.perform(get("/api/v1/analytics/conversion").cookie(session.cookies()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalTracked").value(2))
                .andExpect(jsonPath("$.submittedCount").value(1))
                .andExpect(jsonPath("$.savedExcludedCount").value(1))
                .andExpect(jsonPath("$.interviewConversionRate").value(100.0));

        // 7. Avatar upload rejects invalid bytes and accepts valid PNG
        MockMultipartFile fakePng = new MockMultipartFile("file", "bad.png", "image/png", "not-a-png".getBytes());
        mockMvc.perform(withAuth(multipart("/api/v1/users/me/avatar").file(fakePng), session))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_IMAGE_CONTENT"));

        byte[] minimalPngHeader = new byte[]{(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0};
        MockMultipartFile validPng = new MockMultipartFile("file", "avatar.png", "image/png", minimalPngHeader);
        mockMvc.perform(withAuth(multipart("/api/v1/users/me/avatar").file(validPng), session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasAvatar").value(true));

        // 8. Delete account removes user and cascades all applications
        mockMvc.perform(withAuth(delete("/api/v1/users/me"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "password", "Password123!",
                                "confirmation", "DELETE"))))
                .andExpect(status().isOk());

        assertThat(userRepository.findById(session.userId())).isEmpty();
        assertThat(applicationRepository.findByUserId(session.userId())).isEmpty();
    }
}
