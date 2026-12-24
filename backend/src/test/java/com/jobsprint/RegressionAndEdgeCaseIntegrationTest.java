package com.jobsprint;

import com.jobsprint.security.AuthRateLimitFilter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@TestPropertySource(properties = {
        "jobsprint.security.rate-limit.enabled=true",
        "jobsprint.security.rate-limit.auth-requests-per-minute=3"
})
class RegressionAndEdgeCaseIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private AuthRateLimitFilter rateLimitFilter;

    @BeforeEach
    void resetRateLimits() {
        rateLimitFilter.clearBuckets();
    }

    @Test
    void updatingApplicationWithOverlappingSkillsAndOptimisticLocking() throws Exception {
        AuthSession session = registerUser("Edit App User", "editapp-" + UUID.randomUUID() + "@example.test", "Password123!");

        MvcResult created = mockMvc.perform(withAuth(post("/api/v1/applications"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyName", "SkillKeep Co",
                                "jobTitle", "Backend Engineer",
                                "status", "APPLIED",
                                "requiredSkills", List.of("Java", "JavaScript", "Spring Boot")))))
                .andExpect(status().isCreated())
                .andReturn();
        long appId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();
        long version0 = objectMapper.readTree(created.getResponse().getContentAsString()).get("version").asLong();

        // Update with overlapping skills ("Java") must succeed without unique constraint violation
        mockMvc.perform(withAuth(put("/api/v1/applications/" + appId), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyName", "SkillKeep Co",
                                "jobTitle", "Senior Backend Engineer",
                                "status", "UNDER_REVIEW",
                                "requiredSkills", List.of("Java", "Kubernetes"),
                                "version", version0))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jobTitle").value("Senior Backend Engineer"))
                .andExpect(jsonPath("$.requiredSkills.length()").value(2));

        // Stale version must trigger 409 CONCURRENT_MODIFICATION
        mockMvc.perform(withAuth(put("/api/v1/applications/" + appId), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyName", "SkillKeep Co",
                                "jobTitle", "Stale Title",
                                "status", "UNDER_REVIEW",
                                "requiredSkills", List.of("Java"),
                                "version", version0))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONCURRENT_MODIFICATION"));

        // Skill search with overlapping prefix must return exactly 1 unique paginated row
        mockMvc.perform(get("/api/v1/applications")
                        .cookie(session.cookies())
                        .param("q", "Java")
                        .param("sortBy", "updatedAt")
                        .param("sortDir", "desc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items.length()").value(1));
    }

    @Test
    void updatingProfileRepeatedlyWithOverlappingSkillsRolesAndLocationsSucceeds() throws Exception {
        AuthSession session = registerUser("Profile User", "profile-" + UUID.randomUUID() + "@example.test", "Password123!");

        Map<String, Object> firstProfile = Map.of(
                "fullName", "Profile User",
                "targetRoles", List.of("Backend Engineer", "Full-Stack Engineer"),
                "skills", List.of("Java", "React"),
                "preferredLocations", List.of("Remote", "New York"),
                "preferredWorkModes", List.of("REMOTE", "HYBRID"),
                "expectedSalary", 150000,
                "expectedSalaryCurrency", "USD",
                "timeZone", "America/New_York"
        );

        mockMvc.perform(withAuth(patch("/api/v1/users/me"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(firstProfile)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.skills.length()").value(2));

        // Second profile update keeping overlapping skill/role/location must NOT fail with 409 DATA_CONFLICT
        Map<String, Object> secondProfile = Map.of(
                "fullName", "Profile User Updated",
                "targetRoles", List.of("Backend Engineer", "Staff Engineer"),
                "skills", List.of("Java", "TypeScript"),
                "preferredLocations", List.of("Remote", "Boston"),
                "preferredWorkModes", List.of("REMOTE"),
                "expectedSalary", 165000,
                "expectedSalaryCurrency", "USD",
                "timeZone", "America/New_York"
        );

        mockMvc.perform(withAuth(patch("/api/v1/users/me"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(secondProfile)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Profile User Updated"))
                .andExpect(jsonPath("$.skills.length()").value(2))
                .andExpect(jsonPath("$.targetRoles.length()").value(2))
                .andExpect(jsonPath("$.preferredLocations.length()").value(2));
    }

    @Test
    void spoofedXForwardedForCannotBypassAuthRateLimitAndCorsHeadersPresentOnSecurityErrors() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of(
                "email", "spoof@example.test",
                "password", "WrongPass123!"));

        for (int i = 0; i < 3; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .header("X-Forwarded-For", "198.51.100." + (i + 1))
                            .with(req -> {
                                req.setRemoteAddr("10.10.10.50");
                                return req;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isUnauthorized());
        }

        // 4th request from same remoteAddr with a different spoofed X-Forwarded-For MUST still be rate-limited
        mockMvc.perform(post("/api/v1/auth/login")
                        .header("X-Forwarded-For", "198.51.100.99")
                        .header("Origin", "http://localhost:5173")
                        .with(req -> {
                            req.setRemoteAddr("10.10.10.50");
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"))
                .andExpect(jsonPath("$.code").value("RATE_LIMIT_EXCEEDED"));
    }

    @Test
    void changePasswordRevokesSessionsAndAllowsNewLogin() throws Exception {
        String email = "pwchange-" + UUID.randomUUID() + "@example.test";
        AuthSession session = registerUser("PW Changer", email, "OldPass123!");

        mockMvc.perform(withAuth(patch("/api/v1/auth/password"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "OldPass123!",
                                "newPassword", "NewStrongPass456!"))))
                .andExpect(status().isOk());

        // Old refresh token must be revoked
        mockMvc.perform(withAuth(post("/api/v1/auth/refresh"), session))
                .andExpect(status().isUnauthorized());

        // Login with new password succeeds
        mockMvc.perform(post("/api/v1/auth/login")
                        .with(req -> {
                            req.setRemoteAddr("10.10.10.77");
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "NewStrongPass456!"))))
                .andExpect(status().isOk());
    }

    @Test
    void actuatorHealthRemainsUpWithoutSmtpServer() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }
}
