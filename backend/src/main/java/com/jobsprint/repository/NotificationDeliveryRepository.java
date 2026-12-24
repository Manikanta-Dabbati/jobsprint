package com.jobsprint.repository;

import com.jobsprint.entity.NotificationDelivery;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationDeliveryRepository extends JpaRepository<NotificationDelivery, Long> {
    boolean existsByDedupeKey(String dedupeKey);
    Page<NotificationDelivery> findByUserIdOrderBySentAtDesc(Long userId, Pageable pageable);
}
