package com.jobsprint;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobsprint.security.AuthCookieService;
import jakarta.servlet.http.Cookie;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public abstract class BaseIntegrationTest {

    @Autowired
    protected MockMvc mockMvc;

    @Autowired
    protected ObjectMapper objectMapper;

    protected record AuthSession(Cookie[] cookies, String csrfToken, Long userId, String email) {}

    protected AuthSession registerUser(String fullName, String email, String password) throws Exception {
        String body = objectMapper.writeValueAsString(Map.of(
                "fullName", fullName,
                "email", email,
                "password", password,
                "timeZone", "America/New_York"
        ));
        MvcResult result = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();

        return extractSession(result, email);
    }

    protected AuthSession extractSession(MvcResult result, String email) throws Exception {
        Map<String, Cookie> cookieMap = new LinkedHashMap<>();
        List<String> setCookies = result.getResponse().getHeaders("Set-Cookie");
        for (String header : setCookies) {
            String[] parts = header.split(";");
            if (parts.length > 0 && parts[0].contains("=")) {
                int idx = parts[0].indexOf('=');
                String name = parts[0].substring(0, idx).trim();
                String value = parts[0].substring(idx + 1).trim();
                cookieMap.put(name, new Cookie(name, value));
            }
        }
        String csrf = cookieMap.containsKey(AuthCookieService.CSRF_COOKIE)
                ? cookieMap.get(AuthCookieService.CSRF_COOKIE).getValue()
                : "";
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        Long userId = json.has("user") ? json.get("user").get("id").asLong() : null;
        return new AuthSession(cookieMap.values().toArray(new Cookie[0]), csrf, userId, email);
    }

    protected MockHttpServletRequestBuilder withAuth(MockHttpServletRequestBuilder builder, AuthSession session) {
        return builder
                .cookie(session.cookies())
                .header(AuthCookieService.CSRF_HEADER, session.csrfToken());
    }
}
