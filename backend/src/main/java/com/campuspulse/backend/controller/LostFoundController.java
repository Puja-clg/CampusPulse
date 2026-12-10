package com.campuspulse.backend.controller;

import com.campuspulse.backend.model.LostFoundItem;
import com.campuspulse.backend.service.LostFoundService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/lost-found")
@CrossOrigin(origins = "http://localhost:5173")
public class LostFoundController {

    private final LostFoundService service;

    public LostFoundController(LostFoundService service) {
        this.service = service;
    }

    @PostMapping("/report")
    public ResponseEntity<?> submitReport(
            @RequestParam("reporterName") String reporterName,
            @RequestParam("reporterEmail") String reporterEmail,
            @RequestParam("reportType") String reportType,
            @RequestParam("category") String category,
            @RequestParam("publicTitle") String publicTitle,
            @RequestParam("privateDescription") String privateDescription,
            @RequestParam(value = "securityQuestion", required = false) String securityQuestion,
            @RequestParam(value = "securityAnswer", required = false) String securityAnswer,
            @RequestParam("campusLocation") String campusLocation,
            @RequestParam(value = "image", required = false) MultipartFile image) {
        try {
            LostFoundItem saved = service.createReport(
                    reporterName, reporterEmail, reportType, category, publicTitle,
                    privateDescription, securityQuestion, securityAnswer, campusLocation, image);
            return ResponseEntity.ok(Map.of(
                    "message", "Report submitted securely!",
                    "itemId", saved.getId()
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/public-found")
    public List<Map<String, Object>> getPublicFoundItems() {
        return service.getMaskedPublicFoundItems();
    }

    @GetMapping("/matches")
    public List<Map<String, Object>> getMyMatches(@RequestParam("email") String email) {
        return service.getMatchesForUser(email);
    }

    @PostMapping("/matches/{matchId}/verify")
    public ResponseEntity<Map<String, Object>> verifyMatch(
            @PathVariable Long matchId,
            @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(service.verifyOwnership(matchId, body.get("answer")));
    }
}