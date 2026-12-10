package com.campuspulse.backend.service;

import com.campuspulse.backend.model.ItemMatch;
import com.campuspulse.backend.model.LostFoundItem;
import com.campuspulse.backend.repository.ItemMatchRepository;
import com.campuspulse.backend.repository.LostFoundItemRepository;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.*;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class LostFoundService {

    private final LostFoundItemRepository itemRepo;
    private final ItemMatchRepository matchRepo;
    private final AiClientService aiClient;
    private final Path uploadDir = Paths.get("uploads");

    public LostFoundService(LostFoundItemRepository itemRepo, ItemMatchRepository matchRepo, AiClientService aiClient) {
        this.itemRepo = itemRepo;
        this.matchRepo = matchRepo;
        this.aiClient = aiClient;
    }

    public LostFoundItem createReport(
            String reporterName, String reporterEmail, String reportType,
            String category, String publicTitle, String privateDescription,
            String securityQuestion, String securityAnswer, String campusLocation,
            MultipartFile imageFile) throws Exception {

        LostFoundItem item = new LostFoundItem();
        item.setReporterName(reporterName);
        item.setReporterEmail(reporterEmail);
        item.setReportType(reportType.toUpperCase());
        item.setCategory(category);
        item.setPublicTitle(publicTitle);
        item.setPrivateDescription(privateDescription);
        item.setSecurityQuestion(securityQuestion);
        item.setSecurityAnswer(securityAnswer);
        item.setCampusLocation(campusLocation);

        if (imageFile != null && !imageFile.isEmpty()) {
            Files.createDirectories(uploadDir);
            String filename = UUID.randomUUID() + "_" + imageFile.getOriginalFilename();
            Files.copy(imageFile.getInputStream(), uploadDir.resolve(filename), StandardCopyOption.REPLACE_EXISTING);
            item.setImagePath(filename);

            String embeddingJson = aiClient.extractImageEmbeddingJson(imageFile);
            item.setFeatureVector(embeddingJson);
        }

        LostFoundItem savedItem = itemRepo.save(item);
        runBlindAiMatching(savedItem);
        return savedItem;
    }

    private void runBlindAiMatching(LostFoundItem newItem) {
        String targetType = newItem.getReportType().equals("LOST") ? "FOUND" : "LOST";
        List<LostFoundItem> candidates = itemRepo.findByReportTypeAndStatus(targetType, "OPEN");

        for (LostFoundItem candidate : candidates) {
            if (!candidate.getCategory().equalsIgnoreCase(newItem.getCategory())) continue;

            LostFoundItem lost = newItem.getReportType().equals("LOST") ? newItem : candidate;
            LostFoundItem found = newItem.getReportType().equals("FOUND") ? newItem : candidate;

            String lostFullText = lost.getPublicTitle() + " " + lost.getPrivateDescription() + " " + lost.getCampusLocation();
            String foundFullText = found.getPublicTitle() + " " + found.getPrivateDescription() + " " + found.getCampusLocation();

            Map<String, Object> result = aiClient.compareItems(
                    lost.getFeatureVector(), found.getFeatureVector(), lostFullText, foundFullText);

            if (Boolean.TRUE.equals(result.get("is_match"))) {
                ItemMatch match = new ItemMatch();
                match.setLostItemId(lost.getId());
                match.setFoundItemId(found.getId());
                match.setImageScore(((Number) result.get("image_score")).doubleValue());
                match.setTextScore(((Number) result.get("text_score")).doubleValue());
                match.setFinalScore(((Number) result.get("final_score")).doubleValue());
                matchRepo.save(match);
            }
        }
    }

    public List<Map<String, Object>> getMaskedPublicFoundItems() {
        return itemRepo.findByReportTypeAndStatus("FOUND", "OPEN").stream().map(item -> {
            Map<String, Object> masked = new LinkedHashMap<>();
            masked.put("id", item.getId());
            masked.put("category", item.getCategory());
            masked.put("publicTitle", item.getPublicTitle());
            masked.put("campusLocation", item.getCampusLocation());
            masked.put("createdAt", item.getCreatedAt());
            masked.put("privacyNote", "Photo & identifying marks hidden until ownership verification.");
            return masked;
        }).collect(Collectors.toList());
    }

    public List<Map<String, Object>> getMatchesForUser(String userEmail) {
        List<LostFoundItem> userLostItems = itemRepo.findByReporterEmail(userEmail).stream()
                .filter(i -> "LOST".equals(i.getReportType()))
                .collect(Collectors.toList());

        if (userLostItems.isEmpty()) return Collections.emptyList();

        List<Long> lostIds = userLostItems.stream().map(LostFoundItem::getId).collect(Collectors.toList());
        List<ItemMatch> matches = matchRepo.findByLostItemIdIn(lostIds);

        List<Map<String, Object>> response = new ArrayList<>();
        for (ItemMatch m : matches) {
            LostFoundItem lost = itemRepo.findById(m.getLostItemId()).orElse(null);
            LostFoundItem found = itemRepo.findById(m.getFoundItemId()).orElse(null);
            if (lost == null || found == null) continue;

            Map<String, Object> card = new LinkedHashMap<>();
            card.put("matchId", m.getId());
            card.put("lostItemTitle", lost.getPublicTitle());
            card.put("foundItemTitle", found.getPublicTitle());
            card.put("campusLocation", found.getCampusLocation());
            card.put("confidencePercent", Math.round(m.getFinalScore() * 100));
            card.put("verificationStatus", m.getVerificationStatus());
            card.put("securityQuestion", found.getSecurityQuestion() != null ? found.getSecurityQuestion() : "Describe a unique mark on this item.");

            if ("VERIFIED".equals(m.getVerificationStatus())) {
                card.put("finderName", found.getReporterName());
                card.put("finderEmail", found.getReporterEmail());
                card.put("privateDescription", found.getPrivateDescription());
            }
            response.add(card);
        }
        return response;
    }

    public Map<String, Object> verifyOwnership(Long matchId, String userAnswer) {
        ItemMatch match = matchRepo.findById(matchId).orElseThrow(() -> new RuntimeException("Match not found"));
        LostFoundItem found = itemRepo.findById(match.getFoundItemId()).orElseThrow();
        LostFoundItem lost = itemRepo.findById(match.getLostItemId()).orElseThrow();

        String expected = found.getSecurityAnswer() != null ? found.getSecurityAnswer().trim().toLowerCase() : "";
        String provided = userAnswer != null ? userAnswer.trim().toLowerCase() : "";

        Map<String, Object> res = new LinkedHashMap<>();
        if (!expected.isEmpty() && provided.contains(expected)) {
            match.setVerificationStatus("VERIFIED");
            found.setStatus("CLAIMED");
            lost.setStatus("CLAIMED");
            matchRepo.save(match);
            itemRepo.save(found);
            itemRepo.save(lost);

            res.put("verified", true);
            res.put("message", "Ownership verified! Finder contact details unlocked.");
            res.put("finderName", found.getReporterName());
            res.put("finderEmail", found.getReporterEmail());
        } else {
            res.put("verified", false);
            res.put("message", "Answer did not match the finder's verification check. Try again.");
        }
        return res;
    }
}