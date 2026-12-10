package com.campuspulse.backend.repository;

import com.campuspulse.backend.model.LostFoundItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LostFoundItemRepository extends JpaRepository<LostFoundItem, Long> {
    List<LostFoundItem> findByReportTypeAndStatus(String reportType, String status);
    List<LostFoundItem> findByReporterEmail(String reporterEmail);
}