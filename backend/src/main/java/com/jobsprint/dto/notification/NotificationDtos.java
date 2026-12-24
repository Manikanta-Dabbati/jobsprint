package com.jobsprint.dto.notification;

import com.jobsprint.entity.enums.DeliveryChannel;
import com.jobsprint.entity.enums.DeliveryStatus;
import com.jobsprint.entity.enums.NotificationType;

import java.time.Instant;
import java.util.List;

public final class NotificationDtos {
    private NotificationDtos() {}

    public record NotificationResponse(
            Long id,
            NotificationType type,
            String title,
            String message,
            String relatedEntityType,
            Long relatedEntityId,
            boolean read,
            Instant readAt,
            Instant createdAt
    ) {}

    public record NotificationListResponse(
            List<NotificationResponse> items,
            long unreadCount,
            int page,
            int size,
            long totalElements,
            int totalPages
    ) {}

    public record DeliveryHistoryResponse(
            Long id,
            Long notificationId,
            DeliveryChannel channel,
            String recipient,
            DeliveryStatus status,
            String errorMessage,
            Instant sentAt
    ) {}
}
