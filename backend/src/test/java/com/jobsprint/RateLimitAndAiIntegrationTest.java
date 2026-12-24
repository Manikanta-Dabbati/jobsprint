package com.jobsprint;

import com.jobsprint.security.AuthRateLimitFilter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;

import java.util.Map;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@TestPropertySource(properties = {
        "jobsprint.security.rate-limit.enabled=true",
        "jobsprint.security.rate-limit.auth-requests-per-minute=3"
})
class RateLimitAndAiIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private AuthRateLimitFilter rateLimitFilter;

    @BeforeEach
    void resetBuckets() {
        rateLimitFilter.clearBuckets();
    }

    @Test
    void authEndpointEnforcesRateLimit() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of(
                "email", "ratelimit@example.test",
                "password", "WrongPass123!"));

        for (int i = 0; i < 3; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .with(req -> {
                                req.setRemoteAddr("10.0.0.99");
                                return req;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isUnauthorized());
        }

        // 4th attempt within the minute must be throttled with 429
        mockMvc.perform(post("/api/v1/auth/login")
                        .with(req -> {
                            req.setRemoteAddr("10.0.0.99");
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("RATE_LIMIT_EXCEEDED"));
    }

    @Test
    void aiExtensionRequiresConsentAndReturns503WhenDisabled() throws Exception {
        mockMvc.perform(get("/api/v1/ai/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false))
                .andExpect(jsonPath("$.configured").value(false));

        AuthSession session = registerUser("AI Tester", "ai-" + UUID.randomUUID() + "@example.test", "Password123!");

        // Missing consent rejected with 400
        mockMvc.perform(withAuth(post("/api/v1/ai/summarize-jd"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "jobDescription", "Senior Java Engineer",
                                "consentGranted", false))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        // With consent but disabled by feature flag -> 503 (never fabricated output)
        mockMvc.perform(withAuth(post("/api/v1/ai/summarize-jd"), session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "jobDescription", "Senior Java Engineer",
                                "consentGranted", true))))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("AI_DISABLED"));
    }
}
