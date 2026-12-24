package com.jobsprint.controller;

import com.jobsprint.dto.auth.AuthDtos.*;
import com.jobsprint.dto.common.MessageResponse;
import com.jobsprint.security.SecurityUtils;
import com.jobsprint.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication", description = "Account registration, session management, email verification, and password recovery")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @Operation(summary = "Register a new account")
    public ResponseEntity<AuthActionResponse> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest httpReq,
            HttpServletResponse httpRes) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(authService.register(request, httpReq, httpRes));
    }

    @PostMapping("/login")
    @Operation(summary = "Sign in with email and password")
    public ResponseEntity<AuthActionResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpReq,
            HttpServletResponse httpRes) {
        return ResponseEntity.ok(authService.login(request, httpReq, httpRes));
    }

    @PostMapping("/logout")
    @Operation(summary = "Sign out and revoke current refresh session")
    public ResponseEntity<MessageResponse> logout(HttpServletRequest httpReq, HttpServletResponse httpRes) {
        authService.logout(httpReq, httpRes);
        return ResponseEntity.ok(new MessageResponse("Signed out successfully."));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Rotate refresh token and issue a fresh access token")
    public ResponseEntity<AuthActionResponse> refresh(HttpServletRequest httpReq, HttpServletResponse httpRes) {
        return ResponseEntity.ok(authService.refresh(httpReq, httpRes));
    }

    @PostMapping("/verify-email")
    @Operation(summary = "Verify email address using single-use token")
    public ResponseEntity<MessageResponse> verifyEmail(@Valid @RequestBody VerifyEmailRequest request) {
        authService.verifyEmail(request);
        return ResponseEntity.ok(new MessageResponse("Email address verified successfully."));
    }

    @PostMapping("/resend-verification")
    @Operation(summary = "Resend email verification link")
    public ResponseEntity<MessageResponse> resendVerification(@Valid @RequestBody ResendVerificationRequest request) {
        authService.resendVerification(request);
        return ResponseEntity.ok(new MessageResponse("If an unverified account matches that email, a verification link has been sent."));
    }

    @PostMapping("/forgot-password")
    @Operation(summary = "Request a password reset email")
    public ResponseEntity<MessageResponse> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        authService.forgotPassword(request);
        return ResponseEntity.ok(new MessageResponse("If an account matches that email, password reset instructions have been sent."));
    }

    @PostMapping("/reset-password")
    @Operation(summary = "Reset password using single-use token")
    public ResponseEntity<MessageResponse> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request);
        return ResponseEntity.ok(new MessageResponse("Password has been reset. You can now sign in with your new password."));
    }

    @PatchMapping("/password")
    @Operation(summary = "Change password for the currently signed-in user")
    public ResponseEntity<MessageResponse> changePassword(
            @Valid @RequestBody ChangePasswordRequest request,
            HttpServletResponse httpRes) {
        authService.changePassword(SecurityUtils.requireCurrentUserId(), request, httpRes);
        return ResponseEntity.ok(new MessageResponse("Password changed successfully. Please sign in again."));
    }

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated user")
    public ResponseEntity<AuthUserResponse> me() {
        return ResponseEntity.ok(authService.getCurrentUser(SecurityUtils.requireCurrentUserId()));
    }
}
