package com.jobsprint.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobsprint.exception.ApiError;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Optional;
import java.util.Set;

/**
 * Enforces double-submit cookie CSRF validation for all cookie-authenticated
 * state-changing HTTP requests (POST, PUT, PATCH, DELETE).
 */
@Component
public class DoubleSubmitCsrfFilter extends OncePerRequestFilter {

    private static final Set<String> SAFE_METHODS = Set.of("GET", "HEAD", "OPTIONS", "TRACE");
    private static final Set<String> PUBLIC_AUTH_EXEMPT = Set.of(
            "/api/v1/auth/login",
            "/api/v1/auth/register",
            "/api/v1/auth/forgot-password",
            "/api/v1/auth/reset-password",
            "/api/v1/auth/verify-email",
            "/api/v1/auth/resend-verification"
    );

    private final AuthCookieService cookieService;
    private final ObjectMapper objectMapper;

    public DoubleSubmitCsrfFilter(AuthCookieService cookieService, ObjectMapper objectMapper) {
        this.cookieService = cookieService;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String method = request.getMethod();
        String path = request.getRequestURI();

        if (SAFE_METHODS.contains(method)) {
            if (path.startsWith("/api/v1/")
                    && cookieService.readCookie(request, AuthCookieService.CSRF_COOKIE).isEmpty()) {
                cookieService.issueCsrfCookie(response);
            }
            filterChain.doFilter(request, response);
            return;
        }

        if (!path.startsWith("/api/v1/") || PUBLIC_AUTH_EXEMPT.contains(path)) {
            filterChain.doFilter(request, response);
            return;
        }

        boolean hasAuthCookie = cookieService.readCookie(request, AuthCookieService.ACCESS_COOKIE).isPresent()
                || cookieService.readCookie(request, AuthCookieService.REFRESH_COOKIE).isPresent();
        if (!hasAuthCookie) {
            filterChain.doFilter(request, response);
            return;
        }

        Optional<String> csrfCookie = cookieService.readCookie(request, AuthCookieService.CSRF_COOKIE);
        String csrfHeader = request.getHeader(AuthCookieService.CSRF_HEADER);

        if (csrfCookie.isEmpty() || csrfHeader == null || !TokenUtils.constantTimeEquals(csrfCookie.get(), csrfHeader)) {
            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            ApiError error = ApiError.of(403, "CSRF_INVALID",
                    "Missing or invalid CSRF token.", MDC.get("requestId"));
            objectMapper.writeValue(response.getOutputStream(), error);
            return;
        }

        filterChain.doFilter(request, response);
    }
}
