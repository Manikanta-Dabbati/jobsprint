package com.jobsprint;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ApplicationWorkflowIntegrationTest extends BaseIntegrationTest {

    @Test
    void applicationCrudSearchFilterHistoryNotesAndSafeCsvExport() throws Exception {
        AuthSession session = registerUser("Tracker User", "tracker-" + UUID.randomUUID() + "@example.test", "Password123!");

        // Validation rejects missing required fields and inverted salary range
        mockMvc.perform(withAuth(post("/api/v1/applications"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyName", "",
                                "jobTitle", "Engineer"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        mockMvc.perform(withAuth(post("/api/v1/applications"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyName", "SalaryCheck Inc",
                                "jobTitle", "Engineer",
                                "salaryMin", 200000,
                                "salaryMax", 100000))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_SALARY_RANGE"));

        // Create application 1 with formula-like company name to test CSV injection protection
        MvcResult create1 = mockMvc.perform(withAuth(post("/api/v1/applications"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("companyName", "=HYPERLINK(\"http://evil.test\",\"Acme\")"),
                                Map.entry("jobTitle", "Senior Java Engineer"),
                                Map.entry("jobLocation", "Seattle, WA"),
                                Map.entry("workMode", "REMOTE"),
                                Map.entry("employmentType", "FULL_TIME"),
                                Map.entry("salaryMin", 150000),
                                Map.entry("salaryMax", 180000),
                                Map.entry("salaryCurrency", "USD"),
                                Map.entry("applicationSource", "LinkedIn"),
                                Map.entry("jobPostingUrl", "https://jobs.example.test/123"),
                                Map.entry("status", "APPLIED"),
                                Map.entry("priority", "HIGH"),
                                Map.entry("requiredSkills", List.of("Java", "Spring Boot", "Kubernetes"))
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("APPLIED"))
                .andExpect(jsonPath("$.potentialDuplicate").value(false))
                .andReturn();

        long app1Id = objectMapper.readTree(create1.getResponse().getContentAsString()).get("id").asLong();

        // Duplicate warning detects matching company + job title
        mockMvc.perform(get("/api/v1/applications/check-duplicate")
                        .cookie(session.cookies())
                        .param("companyName", "=HYPERLINK(\"http://evil.test\",\"Acme\")")
                        .param("jobTitle", "Senior Java Engineer"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasPotentialDuplicate").value(true));

        // Transition status and confirm atomic history recording
        mockMvc.perform(withAuth(patch("/api/v1/applications/" + app1Id + "/status"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "status", "INTERVIEW_SCHEDULED",
                                "note", "Passed initial screen"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("INTERVIEW_SCHEDULED"));

        mockMvc.perform(get("/api/v1/applications/" + app1Id + "/history").cookie(session.cookies()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].toStatus").value("APPLIED"))
                .andExpect(jsonPath("$[1].fromStatus").value("APPLIED"))
                .andExpect(jsonPath("$[1].toStatus").value("INTERVIEW_SCHEDULED"));

        // Search by skill ("Kubernetes") and filter by priority
        mockMvc.perform(get("/api/v1/applications")
                        .cookie(session.cookies())
                        .param("q", "Kubernetes")
                        .param("priority", "HIGH"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].id").value(app1Id));

        // Notes CRUD
        MvcResult noteRes = mockMvc.perform(withAuth(post("/api/v1/applications/" + app1Id + "/notes"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Prep",
                                "content", "Study distributed locks"))))
                .andExpect(status().isCreated())
                .andReturn();
        long noteId = objectMapper.readTree(noteRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(withAuth(put("/api/v1/notes/" + noteId), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Updated Prep",
                                "content", "Study Raft and MySQL locks"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Updated Prep"));

        mockMvc.perform(get("/api/v1/applications/" + app1Id + "/notes").cookie(session.cookies()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        // CSV Export escapes spreadsheet formula cells safely
        MvcResult csvRes = mockMvc.perform(get("/api/v1/applications/export").cookie(session.cookies()))
                .andExpect(status().isOk())
                .andReturn();
        String csv = csvRes.getResponse().getContentAsString();
        assertThat(csv).contains("\"'=HYPERLINK");

        // Delete note and application
        mockMvc.perform(withAuth(delete("/api/v1/notes/" + noteId), session))
                .andExpect(status().isNoContent());
        mockMvc.perform(withAuth(delete("/api/v1/applications/" + app1Id), session))
                .andExpect(status().isNoContent());

        MvcResult emptyList = mockMvc.perform(get("/api/v1/applications").cookie(session.cookies()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode listJson = objectMapper.readTree(emptyList.getResponse().getContentAsString());
        assertThat(listJson.get("totalElements").asLong()).isZero();
    }
}
