package com.jobsprint.service;

import com.jobsprint.config.AppProperties;
import com.jobsprint.dto.auth.AuthDtos.*;
import com.jobsprint.entity.EmailVerificationToken;
import com.jobsprint.entity.PasswordResetToken;
import com.jobsprint.entity.RefreshSession;
import com.jobsprint.entity.User;
import com.jobsprint.entity.UserPreferences;
import com.jobsprint.exception.BadRequestException;
import com.jobsprint.exception.ConflictException;
import com.jobsprint.exception.UnauthorizedException;
import com.jobsprint.repository.EmailVerificationTokenRepository;
import com.jobsprint.repository.PasswordResetTokenRepository;
import com.jobsprint.repository.RefreshSessionRepository;
import com.jobsprint.repository.UserPreferencesRepository;
import com.jobsprint.repository.UserRepository;
import com.jobsprint.security.AuthCookieService;
import com.jobsprint.security.JwtService;
import com.jobsprint.security.TokenUtils;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final String GENERIC_LOGIN_ERROR = "Invalid email or password.";
    private static final String GENERIC_TOKEN_ERROR = "This link is invalid or has expired.";
    // Pre-computed BCrypt(12) hash used to equalize login timing when email is not found
    private static final String DUMMY_BCRYPT_HASH =
            "$2a$12$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

    private final UserRepository userRepository;
    private final UserPreferencesRepository preferencesRepository;
    private final RefreshSessionRepository refreshSessionRepository;
    private final EmailVerificationTokenRepository verificationTokenRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthCookieService cookieService;
    private final EmailService emailService;
    private final AppProperties properties;

    public AuthService(
            UserRepository userRepository,
            UserPreferencesRepository preferencesRepository,
            RefreshSessionRepository refreshSessionRepository,
            EmailVerificationTokenRepository verificationTokenRepository,
            PasswordResetTokenRepository passwordResetTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuthCookieService cookieService,
            EmailService emailService,
            AppProperties properties) {
        this.userRepository = userRepository;
        this.preferencesRepository = preferencesRepository;
        this.refreshSessionRepository = refreshSessionRepository;
        this.verificationTokenRepository = verificationTokenRepository;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.cookieService = cookieService;
        this.emailService = emailService;
        this.properties = properties;
    }

    @Transactional
    public AuthActionResponse register(RegisterRequest req, HttpServletRequest httpReq, HttpServletResponse httpRes) {
        String normalizedEmail = req.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("REGISTRATION_UNAVAILABLE",
                    "Unable to complete registration with the provided email address.");
        }

        User user = new User();
        user.setEmail(normalizedEmail);
        user.setFullName(req.fullName().trim());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setEmailVerified(false);
        user.setTimeZone(validateTimeZoneOrDefault(req.timeZone()));
        user = userRepository.save(user);

        UserPreferences prefs = new UserPreferences();
        prefs.setUser(user);
        preferencesRepository.save(prefs);

        String rawVerificationToken = createEmailVerificationToken(user);
        emailService.sendVerificationEmail(user.getEmail(), user.getFullName(), rawVerificationToken);

        issueNewSessionCookies(user, httpReq, httpRes);

        return new AuthActionResponse(
                "Account created. Please check your email to verify your address.",
                toAuthUser(user)
        );
    }

    @Transactional
    public AuthActionResponse login(LoginRequest req, HttpServletRequest httpReq, HttpServletResponse httpRes) {
        String normalizedEmail = req.email().trim().toLowerCase(Locale.ROOT);
        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(normalizedEmail);
        if (userOpt.isEmpty()) {
            passwordEncoder.matches(req.password(), DUMMY_BCRYPT_HASH);
            throw new UnauthorizedException("INVALID_CREDENTIALS", GENERIC_LOGIN_ERROR);
        }

        User user = userOpt.get();
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new UnauthorizedException("INVALID_CREDENTIALS", GENERIC_LOGIN_ERROR);
        }

        issueNewSessionCookies(user, httpReq, httpRes);
        return new AuthActionResponse("Signed in successfully.", toAuthUser(user));
    }

    @Transactional(noRollbackFor = UnauthorizedException.class)
    public AuthActionResponse refresh(HttpServletRequest httpReq, HttpServletResponse httpRes) {
        String rawRefreshToken = cookieService.readCookie(httpReq, AuthCookieService.REFRESH_COOKIE)
                .orElseThrow(() -> new UnauthorizedException("SESSION_EXPIRED", "Session expired. Please sign in again."));

        String tokenHash = TokenUtils.sha256Hex(rawRefreshToken);
        RefreshSession existing = refreshSessionRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> {
                    cookieService.clearAuthCookies(httpRes);
                    return new UnauthorizedException("SESSION_INVALID", "Session expired. Please sign in again.");
                });

        if (existing.isRevoked()) {
            // Possible refresh token reuse attack — revoke the entire token family immediately
            log.warn("Detected reuse of revoked refresh token for family={}. Revoking family.", existing.getFamilyId());
            refreshSessionRepository.revokeFamily(existing.getFamilyId(), Instant.now());
            cookieService.clearAuthCookies(httpRes);
            throw new UnauthorizedException("SESSION_REVOKED", "Session expired. Please sign in again.");
        }

        if (existing.isExpired()) {
            existing.setRevokedAt(Instant.now());
            refreshSessionRepository.save(existing);
            cookieService.clearAuthCookies(httpRes);
            throw new UnauthorizedException("SESSION_EXPIRED", "Session expired. Please sign in again.");
        }

        User user = existing.getUser();
        String newRawRefresh = TokenUtils.generateOpaqueToken(48);
        String newHash = TokenUtils.sha256Hex(newRawRefresh);

        existing.setRevokedAt(Instant.now());
        existing.setReplacedByHash(newHash);
        refreshSessionRepository.save(existing);

        RefreshSession rotated = new RefreshSession();
        rotated.setUser(user);
        rotated.setTokenHash(newHash);
        rotated.setFamilyId(existing.getFamilyId());
        rotated.setExpiresAt(Instant.now().plus(properties.getSecurity().getRefreshExpirationDays(), ChronoUnit.DAYS));
        rotated.setUserAgent(truncate(httpReq.getHeader("User-Agent"), 500));
        rotated.setIpAddress(truncate(httpReq.getRemoteAddr(), 64));
        refreshSessionRepository.save(rotated);

        String accessToken = jwtService.createAccessToken(user);
        cookieService.setAuthCookies(httpRes, accessToken, newRawRefresh);

        return new AuthActionResponse("Session refreshed.", toAuthUser(user));
    }

    @Transactional
    public void logout(HttpServletRequest httpReq, HttpServletResponse httpRes) {
        cookieService.readCookie(httpReq, AuthCookieService.REFRESH_COOKIE).ifPresent(raw -> {
            String hash = TokenUtils.sha256Hex(raw);
            refreshSessionRepository.findByTokenHash(hash).ifPresent(session -> {
                if (!session.isRevoked()) {
                    session.setRevokedAt(Instant.now());
                    refreshSessionRepository.save(session);
                }
            });
        });
        cookieService.clearAuthCookies(httpRes);
    }

    @Transactional
    public void verifyEmail(VerifyEmailRequest req) {
        String hash = TokenUtils.sha256Hex(req.token().trim());
        EmailVerificationToken token = verificationTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new BadRequestException("INVALID_TOKEN", GENERIC_TOKEN_ERROR));

        if (token.isUsed() || token.isExpired()) {
            throw new BadRequestException("INVALID_TOKEN", GENERIC_TOKEN_ERROR);
        }

        token.setUsedAt(Instant.now());
        verificationTokenRepository.save(token);

        User user = token.getUser();
        user.setEmailVerified(true);
        userRepository.save(user);
    }

    @Transactional
    public void resendVerification(ResendVerificationRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase(Locale.ROOT);
        userRepository.findByEmailIgnoreCase(normalizedEmail).ifPresent(user -> {
            if (!user.isEmailVerified()) {
                String rawToken = createEmailVerificationToken(user);
                emailService.sendVerificationEmail(user.getEmail(), user.getFullName(), rawToken);
            }
        });
    }

    @Transactional
    public void forgotPassword(ForgotPasswordRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase(Locale.ROOT);
        userRepository.findByEmailIgnoreCase(normalizedEmail).ifPresent(user -> {
            String rawToken = createPasswordResetToken(user);
            emailService.sendPasswordResetEmail(user.getEmail(), user.getFullName(), rawToken);
        });
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest req) {
        String hash = TokenUtils.sha256Hex(req.token().trim());
        PasswordResetToken token = passwordResetTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new BadRequestException("INVALID_TOKEN", GENERIC_TOKEN_ERROR));

        if (token.isUsed() || token.isExpired()) {
            throw new BadRequestException("INVALID_TOKEN", GENERIC_TOKEN_ERROR);
        }

        token.setUsedAt(Instant.now());
        passwordResetTokenRepository.save(token);

        User user = token.getUser();
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);

        // Revoke all refresh sessions on password reset
        refreshSessionRepository.revokeAllActiveForUser(user.getId(), Instant.now());
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest req, HttpServletResponse httpRes) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("Authentication is required."));

        if (!passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("INVALID_CURRENT_PASSWORD", "Current password is incorrect.");
        }
        if (passwordEncoder.matches(req.newPassword(), user.getPasswordHash())) {
            throw new BadRequestException("PASSWORD_REUSE", "New password must be different from your current password.");
        }

        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);

        // Revoke all refresh sessions and clear cookies so user signs in cleanly with new password
        refreshSessionRepository.revokeAllActiveForUser(user.getId(), Instant.now());
        cookieService.clearAuthCookies(httpRes);
    }

    @Transactional(readOnly = true)
    public AuthUserResponse getCurrentUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("Authentication is required."));
        return toAuthUser(user);
    }

    public String createEmailVerificationToken(User user) {
        String raw = TokenUtils.generateOpaqueToken(32);
        EmailVerificationToken entity = new EmailVerificationToken();
        entity.setUser(user);
        entity.setTokenHash(TokenUtils.sha256Hex(raw));
        entity.setExpiresAt(Instant.now().plus(24, ChronoUnit.HOURS));
        verificationTokenRepository.save(entity);
        return raw;
    }

    public String createPasswordResetToken(User user) {
        String raw = TokenUtils.generateOpaqueToken(32);
        PasswordResetToken entity = new PasswordResetToken();
        entity.setUser(user);
        entity.setTokenHash(TokenUtils.sha256Hex(raw));
        entity.setExpiresAt(Instant.now().plus(1, ChronoUnit.HOURS));
        passwordResetTokenRepository.save(entity);
        return raw;
    }

    private void issueNewSessionCookies(User user, HttpServletRequest httpReq, HttpServletResponse httpRes) {
        String rawRefresh = TokenUtils.generateOpaqueToken(48);
        RefreshSession session = new RefreshSession();
        session.setUser(user);
        session.setTokenHash(TokenUtils.sha256Hex(rawRefresh));
        session.setFamilyId(UUID.randomUUID().toString());
        session.setExpiresAt(Instant.now().plus(properties.getSecurity().getRefreshExpirationDays(), ChronoUnit.DAYS));
        session.setUserAgent(truncate(httpReq.getHeader("User-Agent"), 500));
        session.setIpAddress(truncate(httpReq.getRemoteAddr(), 64));
        refreshSessionRepository.save(session);

        String accessToken = jwtService.createAccessToken(user);
        cookieService.setAuthCookies(httpRes, accessToken, rawRefresh);
    }

    private AuthUserResponse toAuthUser(User user) {
        boolean hasAvatar = user.getAvatarPath() != null && !user.getAvatarPath().isBlank();
        String avatarUrl = hasAvatar
                ? "/api/v1/users/me/avatar?v=" + TokenUtils.sha256Hex(user.getAvatarPath()).substring(0, 12)
                : null;
        return new AuthUserResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.isEmailVerified(),
                hasAvatar,
                avatarUrl,
                user.getTimeZone(),
                user.getCreatedAt()
        );
    }

    private String validateTimeZoneOrDefault(String tz) {
        if (tz == null || tz.isBlank()) {
            return "UTC";
        }
        try {
            return ZoneId.of(tz.trim()).getId();
        } catch (Exception ex) {
            return "UTC";
        }
    }

    private String truncate(String s, int max) {
        if (s == null) return null;
        return s.length() <= max ? s : s.substring(0, max);
    }
}
