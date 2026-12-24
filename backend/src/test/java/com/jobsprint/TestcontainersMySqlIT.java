package com.jobsprint;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobsprint.security.AuthCookieService;
import jakarta.servlet.http.Cookie;
import org.springframework.test.web.servlet.MvcResult;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Full MySQL 8 Testcontainers integration test verifying Flyway migrations and Spring Data JPA
 * against a real MySQL 8.0.40 container. Automatically skips if Docker daemon is unavailable.
 */
@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest
@AutoConfigureMockMvc
class TestcontainersMySqlIT {

    @Container
    static final MySQLContainer<?> MYSQL = new MySQLContainer<>("mysql:8.0.40")
            .withDatabaseName("jobsprint_it")
            .withUsername("jobsprint_test")
            .withPassword("jobsprint_test_pass");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", MYSQL::getJdbcUrl);
        registry.add("spring.datasource.username", MYSQL::getUsername);
        registry.add("spring.datasource.password", MYSQL::getPassword);
        registry.add("spring.datasource.driver-class-name", () -> "com.mysql.cj.jdbc.Driver");
        registry.add("jobsprint.mail.enabled", () -> "false");
        registry.add("jobsprint.scheduler.enabled", () -> "false");
        registry.add("jobsprint.security.rate-limit.enabled", () -> "false");
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void flywayMigrationsAndRegistrationWorkOnRealMySql8() throws Exception {
        MvcResult reg = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "MySQL Container User",
                                "email", "mysql-it@example.test",
                                "password", "SecurePass123!"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.email").value("mysql-it@example.test"))
                .andReturn();

        Map<String, Cookie> cookieMap = new LinkedHashMap<>();
        for (String header : reg.getResponse().getHeaders("Set-Cookie")) {
            String[] parts = header.split(";");
            if (parts.length > 0 && parts[0].contains("=")) {
                int idx = parts[0].indexOf('=');
                cookieMap.put(parts[0].substring(0, idx).trim(),
                        new Cookie(parts[0].substring(0, idx).trim(), parts[0].substring(idx + 1).trim()));
            }
        }
        Cookie[] cookies = cookieMap.values().toArray(new Cookie[0]);
        String csrf = cookieMap.get(AuthCookieService.CSRF_COOKIE).getValue();

        MvcResult created = mockMvc.perform(post("/api/v1/applications")
                        .cookie(cookies)
                        .header(AuthCookieService.CSRF_HEADER, csrf)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyName", "MySQL Corp",
                                "jobTitle", "Java Engineer",
                                "status", "APPLIED",
                                "requiredSkills", List.of("Java", "MySQL")))))
                .andExpect(status().isCreated())
                .andReturn();
        long appId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        // Verify overlapping skill update & EXISTS skill search + ORDER BY on real MySQL 8
        mockMvc.perform(put("/api/v1/applications/" + appId)
                        .cookie(cookies)
                        .header(AuthCookieService.CSRF_HEADER, csrf)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyName", "MySQL Corp",
                                "jobTitle", "Senior Java Engineer",
                                "status", "UNDER_REVIEW",
                                "requiredSkills", List.of("Java", "Spring Boot")))))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/applications")
                        .cookie(cookies)
                        .param("q", "Java")
                        .param("sortBy", "updatedAt")
                        .param("sortDir", "desc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));
    }
}
