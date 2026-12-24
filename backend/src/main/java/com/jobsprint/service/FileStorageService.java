package com.jobsprint.service;

import com.jobsprint.config.AppProperties;
import com.jobsprint.exception.BadRequestException;
import com.jobsprint.exception.ResourceNotFoundException;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import java.util.UUID;

@Service
public class FileStorageService {

    private static final Map<String, String> ALLOWED_CONTENT_TYPES = Map.of(
            "image/png", ".png",
            "image/jpeg", ".jpg",
            "image/webp", ".webp"
    );

    private final Path uploadRoot;
    private final long maxAvatarSizeBytes;

    public FileStorageService(AppProperties properties) {
        this.uploadRoot = Paths.get(properties.getStorage().getUploadDir()).toAbsolutePath().normalize();
        this.maxAvatarSizeBytes = properties.getStorage().getMaxAvatarSizeBytes();
    }

    public String storeAvatar(Long userId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("EMPTY_FILE", "Please select an image file to upload.");
        }
        if (file.getSize() > maxAvatarSizeBytes) {
            throw new BadRequestException("FILE_TOO_LARGE",
                    "Avatar image must be smaller than " + (maxAvatarSizeBytes / (1024 * 1024)) + " MB.");
        }

        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_CONTENT_TYPES.containsKey(contentType.toLowerCase())) {
            throw new BadRequestException("UNSUPPORTED_FILE_TYPE",
                    "Only PNG, JPEG, and WebP images are allowed.");
        }

        byte[] header = new byte[12];
        try (InputStream is = file.getInputStream()) {
            int read = is.read(header);
            if (read < 4 || !matchesMagicBytes(contentType.toLowerCase(), header, read)) {
                throw new BadRequestException("INVALID_IMAGE_CONTENT",
                        "Uploaded file content does not match a valid PNG, JPEG, or WebP image.");
            }
        } catch (IOException ex) {
            throw new BadRequestException("FILE_READ_ERROR", "Unable to read uploaded file.");
        }

        String extension = ALLOWED_CONTENT_TYPES.get(contentType.toLowerCase());
        String filename = "avatar-" + userId + "-" + UUID.randomUUID() + extension;

        try {
            Path avatarDir = uploadRoot.resolve("avatars").normalize();
            Files.createDirectories(avatarDir);
            Path target = avatarDir.resolve(filename).normalize();
            if (!target.startsWith(avatarDir)) {
                throw new BadRequestException("INVALID_PATH", "Invalid storage path.");
            }
            try (InputStream is = file.getInputStream()) {
                Files.copy(is, target, StandardCopyOption.REPLACE_EXISTING);
            }
            return "avatars/" + filename;
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to store avatar file", ex);
        }
    }

    public Resource loadAvatar(String relativePath) {
        if (relativePath == null || relativePath.isBlank()) {
            throw new ResourceNotFoundException("Avatar not found.");
        }
        Path resolved = uploadRoot.resolve(relativePath).normalize();
        if (!resolved.startsWith(uploadRoot) || !Files.exists(resolved)) {
            throw new ResourceNotFoundException("Avatar not found.");
        }
        try {
            return new UrlResource(resolved.toUri());
        } catch (MalformedURLException ex) {
            throw new ResourceNotFoundException("Avatar not found.");
        }
    }

    public String detectMediaType(String relativePath) {
        if (relativePath == null) return "application/octet-stream";
        String lower = relativePath.toLowerCase();
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        return "application/octet-stream";
    }

    public void deleteQuietly(String relativePath) {
        if (relativePath == null || relativePath.isBlank()) {
            return;
        }
        try {
            Path resolved = uploadRoot.resolve(relativePath).normalize();
            if (resolved.startsWith(uploadRoot)) {
                Files.deleteIfExists(resolved);
            }
        } catch (IOException ignored) {
        }
    }

    private boolean matchesMagicBytes(String contentType, byte[] header, int len) {
        return switch (contentType) {
            case "image/png" -> len >= 8
                    && (header[0] & 0xFF) == 0x89
                    && header[1] == 'P' && header[2] == 'N' && header[3] == 'G';
            case "image/jpeg" -> len >= 3
                    && (header[0] & 0xFF) == 0xFF
                    && (header[1] & 0xFF) == 0xD8
                    && (header[2] & 0xFF) == 0xFF;
            case "image/webp" -> len >= 12
                    && header[0] == 'R' && header[1] == 'I' && header[2] == 'F' && header[3] == 'F'
                    && header[8] == 'W' && header[9] == 'E' && header[10] == 'B' && header[11] == 'P';
            default -> false;
        };
    }
}
