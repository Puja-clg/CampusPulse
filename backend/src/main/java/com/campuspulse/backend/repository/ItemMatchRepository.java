package com.campuspulse.backend.repository;

import com.campuspulse.backend.model.ItemMatch;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ItemMatchRepository extends JpaRepository<ItemMatch, Long> {
    List<ItemMatch> findByLostItemIdIn(List<Long> lostItemIds);
}
