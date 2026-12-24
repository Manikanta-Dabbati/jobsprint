package com.jobsprint.controller;

import com.jobsprint.dto.common.MessageResponse;
import com.jobsprint.dto.profile.ProfileDtos.*;
import com.jobsprint.security.SecurityUtils;
import com.jobsprint.service.ProfileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api/v1/users/me")
@Tag(name = "Profile & Preferences", description = "Manage user profile, avatar upload, preferences, and account deletion")
public class UserController {

    private final ProfileService profileService;

    public UserController(ProfileService profileService) {
        this.profileService = profileService;
    }

    @GetMapping
    @Operation(summary = "Get current user's profile")
    public ResponseEntity<UserProfileResponse> getProfile() {
        return ResponseEntity.ok(profileService.getProfile(SecurityUtils.requireCurrentUserId()));
    }

    @PatchMapping
    @Operation(summary = "Update current user's profile")
    public ResponseEntity<UserProfileResponse> updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
        return ResponseEntity.ok(profileService.updateProfile(SecurityUtils.requireCurrentUserId(), request));
    }

    @PostMapping(value = "/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload or replace profile avatar image (PNG, JPEG, WebP up to 2MB)")
    public ResponseEntity<UserProfileResponse> uploadAvatar(@RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(profileService.uploadAvatar(SecurityUtils.requireCurrentUserId(), file));
    }

    @GetMapping("/avatar")
    @Operation(summary = "Fetch current user's avatar image")
    public ResponseEntity<Resource> getAvatar() {
        ProfileService.AvatarPayload payload = profileService.getAvatar(SecurityUtils.requireCurrentUserId());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(5, TimeUnit.MINUTES).cachePrivate())
                .contentType(MediaType.parseMediaType(payload.mediaType()))
                .body(payload.resource());
    }

    @DeleteMapping("/avatar")
    @Operation(summary = "Remove profile avatar")
    public ResponseEntity<UserProfileResponse> removeAvatar() {
        return ResponseEntity.ok(profileService.removeAvatar(SecurityUtils.requireCurrentUserId()));
    }

    @GetMapping("/preferences")
    @Operation(summary = "Get current user's theme and notification preferences")
    public ResponseEntity<UserPreferencesResponse> getPreferences() {
        return ResponseEntity.ok(profileService.getPreferences(SecurityUtils.requireCurrentUserId()));
    }

    @PutMapping("/preferences")
    @Operation(summary = "Update current user's theme and notification preferences")
    public ResponseEntity<UserPreferencesResponse> updatePreferences(
            @Valid @RequestBody UpdatePreferencesRequest request) {
        return ResponseEntity.ok(profileService.updatePreferences(SecurityUtils.requireCurrentUserId(), request));
    }

    @DeleteMapping
    @Operation(summary = "Permanently delete the user account and all associated data")
    public ResponseEntity<MessageResponse> deleteAccount(
            @Valid @RequestBody DeleteAccountRequest request,
            HttpServletResponse httpRes) {
        profileService.deleteAccount(SecurityUtils.requireCurrentUserId(), request, httpRes);
        return ResponseEntity.ok(new MessageResponse("Your account and all associated data have been permanently deleted."));
    }
}
