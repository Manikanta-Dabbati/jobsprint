package com.jobsprint;

import com.jobsprint.entity.User;
import com.jobsprint.repository.UserRepository;
import com.jobsprint.security.AuthCookieService;
import com.jobsprint.service.AuthService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AuthAndSecurityIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AuthService authService;

    @Test
    void fullAuthLifecycleAndTokenRotationAndRevocation() throws Exception {
        String email = "auth-" + UUID.randomUUID() + "@example.test";
        AuthSession session = registerUser("Jane Doe", email, "StrongPass123!");

        // Duplicate email registration rejected
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Jane Clone",
                                "email", email,
                                "password", "AnotherPass123!"))))
                .andExpect(status().isConflict());

        // /auth/me works with cookie
        mockMvc.perform(get("/api/v1/auth/me").cookie(session.cookies()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.emailVerified").value(false));

        // Unauthenticated /auth/me rejected
        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized());

        // CSRF protection rejects state-changing cookie-authenticated call without X-XSRF-TOKEN header
        mockMvc.perform(post("/api/v1/applications")
                        .cookie(session.cookies())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyName", "CSRF Corp",
                                "jobTitle", "Engineer"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("CSRF_INVALID"));

        // Verify email with single-use token
        User user = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        String verifyToken = authService.createEmailVerificationToken(user);
        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("token", verifyToken))))
                .andExpect(status().isOk());

        // Reusing verification token fails
        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("token", verifyToken))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/auth/me").cookie(session.cookies()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.emailVerified").value(true));

        // Refresh rotates session
        MvcResult refreshRes = mockMvc.perform(withAuth(post("/api/v1/auth/refresh"), session))
                .andExpect(status().isOk())
                .andReturn();
        AuthSession rotatedSession = extractSession(refreshRes, email);

        // Reusing old refresh token triggers family revocation
        mockMvc.perform(withAuth(post("/api/v1/auth/refresh"), session))
                .andExpect(status().isUnauthorized());
        // And the rotated token in the same family is now revoked too!
        mockMvc.perform(withAuth(post("/api/v1/auth/refresh"), rotatedSession))
                .andExpect(status().isUnauthorized());

        // Login with wrong password vs unknown email yields identical generic error message
        MvcResult wrongPass = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "WrongPass999!"))))
                .andExpect(status().isUnauthorized())
                .andReturn();
        MvcResult wrongEmail = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "nobody@example.test", "password", "WrongPass999!"))))
                .andExpect(status().isUnauthorized())
                .andReturn();
        assertThat(objectMapper.readTree(wrongPass.getResponse().getContentAsString()).get("message").asText())
                .isEqualTo(objectMapper.readTree(wrongEmail.getResponse().getContentAsString()).get("message").asText());

        // Login succeeds and logout revokes refresh session
        MvcResult loginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "StrongPass123!"))))
                .andExpect(status().isOk())
                .andReturn();
        AuthSession loggedIn = extractSession(loginRes, email);

        mockMvc.perform(withAuth(post("/api/v1/auth/logout"), loggedIn))
                .andExpect(status().isOk());

        mockMvc.perform(withAuth(post("/api/v1/auth/refresh"), loggedIn))
                .andExpect(status().isUnauthorized());

        // Password reset revokes active sessions and updates password
        MvcResult login2 = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "StrongPass123!"))))
                .andExpect(status().isOk())
                .andReturn();
        AuthSession preResetSession = extractSession(login2, email);

        String resetToken = authService.createPasswordResetToken(user);
        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", resetToken,
                                "newPassword", "ResetPass456!"))))
                .andExpect(status().isOk());

        // Pre-reset refresh session is revoked
        mockMvc.perform(withAuth(post("/api/v1/auth/refresh"), preResetSession))
                .andExpect(status().isUnauthorized());

        // Can sign in with new password
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "ResetPass456!"))))
                .andExpect(status().isOk());
    }

    @Test
    void crossUserAccessIsStrictlyBlocked() throws Exception {
        AuthSession userA = registerUser("User A", "usera-" + UUID.randomUUID() + "@example.test", "Password123!");
        AuthSession userB = registerUser("User B", "userb-" + UUID.randomUUID() + "@example.test", "Password123!");

        MvcResult createRes = mockMvc.perform(withAuth(post("/api/v1/applications"), userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyName", "Private Corp",
                                "jobTitle", "Principal Engineer"))))
                .andExpect(status().isCreated())
                .andReturn();
        long appId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        // User B cannot view, update, change status, view history, or delete User A's application
        mockMvc.perform(get("/api/v1/applications/" + appId).cookie(userB.cookies()))
                .andExpect(status().isNotFound());
        mockMvc.perform(withAuth(patch("/api/v1/applications/" + appId + "/status"), userB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "REJECTED"))))
                .andExpect(status().isNotFound());
        mockMvc.perform(withAuth(delete("/api/v1/applications/" + appId), userB))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/applications/" + appId + "/history").cookie(userB.cookies()))
                .andExpect(status().isNotFound());

        // Verify CSRF cookie header name constant exists
        assertThat(AuthCookieService.CSRF_HEADER).isEqualTo("X-XSRF-TOKEN");
    }
}
