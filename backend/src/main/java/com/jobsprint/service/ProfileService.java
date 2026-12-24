package com.jobsprint.service;

import com.jobsprint.dto.profile.ProfileDtos.*;
import com.jobsprint.entity.User;
import com.jobsprint.entity.UserPreferredLocation;
import com.jobsprint.entity.UserPreferences;
import com.jobsprint.entity.UserSkill;
import com.jobsprint.entity.UserTargetRole;
import com.jobsprint.entity.enums.WorkMode;
import com.jobsprint.exception.BadRequestException;
import com.jobsprint.exception.ConflictException;
import com.jobsprint.exception.ResourceNotFoundException;
import com.jobsprint.repository.UserPreferencesRepository;
import com.jobsprint.repository.UserRepository;
import com.jobsprint.security.AuthCookieService;
import com.jobsprint.security.TokenUtils;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.io.Resource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.ZoneId;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ProfileService {

    private final UserRepository userRepository;
    private final UserPreferencesRepository preferencesRepository;
    private final FileStorageService fileStorageService;
    private final PasswordEncoder passwordEncoder;
    private final AuthCookieService cookieService;

    public ProfileService(
            UserRepository userRepository,
            UserPreferencesRepository preferencesRepository,
            FileStorageService fileStorageService,
            PasswordEncoder passwordEncoder,
            AuthCookieService cookieService) {
        this.userRepository = userRepository;
        this.preferencesRepository = preferencesRepository;
        this.fileStorageService = fileStorageService;
        this.passwordEncoder = passwordEncoder;
        this.cookieService = cookieService;
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(Long userId) {
        User user = requireUser(userId);
        return toProfileResponse(user);
    }

    @Transactional
    public UserProfileResponse updateProfile(Long userId, UpdateProfileRequest req) {
        User user = requireUser(userId);
        if (req.version() != null && !req.version().equals(user.getVersion())) {
            throw new ConflictException("CONCURRENT_MODIFICATION",
                    "Your profile was updated elsewhere. Please reload and try again.");
        }
        String validTz = validateTimeZone(req.timeZone());

        user.setFullName(req.fullName().trim());
        user.setTimeZone(validTz);
        user.setExpectedSalary(req.expectedSalary());
        if (req.expectedSalaryCurrency() != null && !req.expectedSalaryCurrency().isBlank()) {
            user.setExpectedSalaryCurrency(req.expectedSalaryCurrency().trim().toUpperCase(Locale.ROOT));
        }

        if (req.preferredWorkModes() != null) {
            String joined = req.preferredWorkModes().stream()
                    .distinct()
                    .map(Enum::name)
                    .collect(Collectors.joining(","));
            user.setPreferredWorkModes(joined.isEmpty() ? null : joined);
        }

        if (req.skills() != null) {
            Map<String, String> desired = dedupeMap(req.skills());
            user.getSkills().removeIf(existing -> !desired.containsKey(existing.getSkillName().toLowerCase(Locale.ROOT)));
            Set<String> kept = user.getSkills().stream()
                    .map(s -> s.getSkillName().toLowerCase(Locale.ROOT))
                    .collect(Collectors.toSet());
            for (Map.Entry<String, String> e : desired.entrySet()) {
                if (!kept.contains(e.getKey())) {
                    user.getSkills().add(new UserSkill(user, e.getValue()));
                }
            }
        }
        if (req.targetRoles() != null) {
            Map<String, String> desired = dedupeMap(req.targetRoles());
            user.getTargetRoles().removeIf(existing -> !desired.containsKey(existing.getRoleName().toLowerCase(Locale.ROOT)));
            Set<String> kept = user.getTargetRoles().stream()
                    .map(r -> r.getRoleName().toLowerCase(Locale.ROOT))
                    .collect(Collectors.toSet());
            for (Map.Entry<String, String> e : desired.entrySet()) {
                if (!kept.contains(e.getKey())) {
                    user.getTargetRoles().add(new UserTargetRole(user, e.getValue()));
                }
            }
        }
        if (req.preferredLocations() != null) {
            Map<String, String> desired = dedupeMap(req.preferredLocations());
            user.getPreferredLocations().removeIf(existing -> !desired.containsKey(existing.getLocationName().toLowerCase(Locale.ROOT)));
            Set<String> kept = user.getPreferredLocations().stream()
                    .map(l -> l.getLocationName().toLowerCase(Locale.ROOT))
                    .collect(Collectors.toSet());
            for (Map.Entry<String, String> e : desired.entrySet()) {
                if (!kept.contains(e.getKey())) {
                    user.getPreferredLocations().add(new UserPreferredLocation(user, e.getValue()));
                }
            }
        }

        user = userRepository.save(user);
        return toProfileResponse(user);
    }

    @Transactional
    public UserProfileResponse uploadAvatar(Long userId, MultipartFile file) {
        User user = requireUser(userId);
        String oldPath = user.getAvatarPath();
        String newPath = fileStorageService.storeAvatar(userId, file);
        user.setAvatarPath(newPath);
        user = userRepository.save(user);
        if (oldPath != null && !oldPath.equals(newPath)) {
            fileStorageService.deleteQuietly(oldPath);
        }
        return toProfileResponse(user);
    }

    @Transactional(readOnly = true)
    public AvatarPayload getAvatar(Long userId) {
        User user = requireUser(userId);
        Resource resource = fileStorageService.loadAvatar(user.getAvatarPath());
        String mediaType = fileStorageService.detectMediaType(user.getAvatarPath());
        return new AvatarPayload(resource, mediaType);
    }

    @Transactional
    public UserProfileResponse removeAvatar(Long userId) {
        User user = requireUser(userId);
        String oldPath = user.getAvatarPath();
        user.setAvatarPath(null);
        user = userRepository.save(user);
        fileStorageService.deleteQuietly(oldPath);
        return toProfileResponse(user);
    }

    @Transactional
    public UserPreferencesResponse getPreferences(Long userId) {
        UserPreferences prefs = preferencesRepository.findByUserId(userId)
                .orElseGet(() -> {
                    UserPreferences created = new UserPreferences();
                    created.setUser(requireUser(userId));
                    return preferencesRepository.save(created);
                });
        return toPreferencesResponse(prefs);
    }

    @Transactional
    public UserPreferencesResponse updatePreferences(Long userId, UpdatePreferencesRequest req) {
        UserPreferences prefs = preferencesRepository.findByUserId(userId)
                .orElseGet(() -> {
                    UserPreferences created = new UserPreferences();
                    created.setUser(requireUser(userId));
                    return created;
                });

        prefs.setTheme(req.theme());
        prefs.setEmailRemindersEnabled(req.emailRemindersEnabled());
        prefs.setInAppRemindersEnabled(req.inAppRemindersEnabled());
        prefs.setInterviewReminderHoursBefore(req.interviewReminderHoursBefore());
        prefs.setFollowUpReminderHoursBefore(req.followUpReminderHoursBefore());
        prefs.setWeeklyDigestEnabled(req.weeklyDigestEnabled());
        prefs = preferencesRepository.save(prefs);
        return toPreferencesResponse(prefs);
    }

    @Transactional
    public void deleteAccount(Long userId, DeleteAccountRequest req, HttpServletResponse httpRes) {
        User user = requireUser(userId);
        if (!"DELETE".equals(req.confirmation())) {
            throw new BadRequestException("CONFIRMATION_REQUIRED", "Please type DELETE to confirm account deletion.");
        }
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new BadRequestException("INVALID_PASSWORD", "Password is incorrect.");
        }

        String avatarPath = user.getAvatarPath();
        userRepository.delete(user);
        userRepository.flush();
        fileStorageService.deleteQuietly(avatarPath);
        cookieService.clearAuthCookies(httpRes);
    }

    private User requireUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
    }

    private UserProfileResponse toProfileResponse(User user) {
        boolean hasAvatar = user.getAvatarPath() != null && !user.getAvatarPath().isBlank();
        List<WorkMode> modes = new ArrayList<>();
        if (user.getPreferredWorkModes() != null && !user.getPreferredWorkModes().isBlank()) {
            for (String token : user.getPreferredWorkModes().split(",")) {
                try {
                    modes.add(WorkMode.valueOf(token.trim()));
                } catch (IllegalArgumentException ignored) {}
            }
        }
        String avatarUrl = hasAvatar
                ? "/api/v1/users/me/avatar?v=" + TokenUtils.sha256Hex(user.getAvatarPath()).substring(0, 12)
                : null;
        return new UserProfileResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.isEmailVerified(),
                hasAvatar,
                avatarUrl,
                user.getTargetRoles().stream().map(UserTargetRole::getRoleName).toList(),
                user.getSkills().stream().map(UserSkill::getSkillName).toList(),
                user.getPreferredLocations().stream().map(UserPreferredLocation::getLocationName).toList(),
                modes,
                user.getExpectedSalary(),
                user.getExpectedSalaryCurrency(),
                user.getTimeZone(),
                user.getVersion(),
                user.getCreatedAt(),
                user.getUpdatedAt()
        );
    }

    private UserPreferencesResponse toPreferencesResponse(UserPreferences prefs) {
        return new UserPreferencesResponse(
                prefs.getTheme(),
                prefs.isEmailRemindersEnabled(),
                prefs.isInAppRemindersEnabled(),
                prefs.getInterviewReminderHoursBefore(),
                prefs.getFollowUpReminderHoursBefore(),
                prefs.isWeeklyDigestEnabled(),
                prefs.getUpdatedAt()
        );
    }

    private Map<String, String> dedupeMap(List<String> list) {
        Map<String, String> map = new LinkedHashMap<>();
        for (String item : list) {
            if (item != null && !item.isBlank()) {
                String trimmed = item.trim();
                map.putIfAbsent(trimmed.toLowerCase(Locale.ROOT), trimmed);
            }
        }
        return map;
    }

    private String validateTimeZone(String tz) {
        try {
            return ZoneId.of(tz.trim()).getId();
        } catch (Exception ex) {
            throw new BadRequestException("INVALID_TIME_ZONE", "Invalid IANA time zone: " + tz);
        }
    }

    public record AvatarPayload(Resource resource, String mediaType) {}
}
