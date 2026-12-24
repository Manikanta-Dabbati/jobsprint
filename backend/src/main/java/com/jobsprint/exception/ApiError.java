package com.jobsprint.exception;

import java.time.Instant;
import java.util.Map;

public record ApiError(
        Instant timestamp,
        int status,
        String code,
        String message,
        String requestId,
        Map<String, String> fieldErrors
) {
    public static ApiError of(int status, String code, String message, String requestId) {
        return new ApiError(Instant.now(), status, code, message, requestId, Map.of());
    }

    public static ApiError of(int status, String code, String message, String requestId, Map<String, String> fieldErrors) {
        return new ApiError(Instant.now(), status, code, message, requestId, fieldErrors == null ? Map.of() : fieldErrors);
    }
}
