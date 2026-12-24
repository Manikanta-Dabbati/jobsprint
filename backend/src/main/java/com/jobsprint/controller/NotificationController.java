package com.jobsprint.controller;

import com.jobsprint.dto.common.MessageResponse;
import com.jobsprint.dto.common.PageResponse;
import com.jobsprint.dto.notification.NotificationDtos.*;
import com.jobsprint.security.SecurityUtils;
import com.jobsprint.service.NotificationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/notifications")
@Tag(name = "Notifications", description = "In-app notification center and delivery history")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    @Operation(summary = "List notifications with unread count")
    public ResponseEntity<NotificationListResponse> list(
            @RequestParam(defaultValue = "false") boolean unreadOnly,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(notificationService.list(SecurityUtils.requireCurrentUserId(), unreadOnly, page, size));
    }

    @PatchMapping("/{id}/read")
    @Operation(summary = "Mark a notification as read")
    public ResponseEntity<NotificationResponse> markRead(@PathVariable Long id) {
        return ResponseEntity.ok(notificationService.markRead(SecurityUtils.requireCurrentUserId(), id));
    }

    @PostMapping("/read-all")
    @Operation(summary = "Mark all unread notifications as read")
    public ResponseEntity<MessageResponse> markAllRead() {
        int updated = notificationService.markAllRead(SecurityUtils.requireCurrentUserId());
        return ResponseEntity.ok(new MessageResponse("Marked " + updated + " notifications as read."));
    }

    @GetMapping("/deliveries")
    @Operation(summary = "Get reminder notification delivery history")
    public ResponseEntity<PageResponse<DeliveryHistoryResponse>> deliveries(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(notificationService.listDeliveries(SecurityUtils.requireCurrentUserId(), page, size));
    }
}
