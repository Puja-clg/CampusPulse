package com.campuspulse.backend.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;

@Service
public class AiClientService {

    @Value("${ai.service.url}")
    private String aiServiceUrl;

    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper objectMapper = new ObjectMapper();

    public String extractImageEmbeddingJson(MultipartFile file) {
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);

            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("file", new ByteArrayResource(file.getBytes()) {
                @Override
                public String getFilename() {
                    return file.getOriginalFilename() != null ? file.getOriginalFilename() : "upload.jpg";
                }
            });

            HttpEntity<MultiValueMap<String, Object>> requestEntity = new HttpEntity<>(body, headers);
            ResponseEntity response = restTemplate.postForEntity(
                    aiServiceUrl + "/extract-features", requestEntity, Map.class);

            if (response.getBody() != null && response.getBody().containsKey("embedding")) {
                return objectMapper.writeValueAsString(response.getBody().get("embedding"));
            }
        } catch (Exception e) {
            System.err.println("AI Feature Extraction failed: " + e.getMessage());
        }
        return "[]";
    }

    public Map<String, Object> compareItems(String lostVecJson, String foundVecJson, String lostText, String foundText) {
        try {
            List<Double> lostVec = (lostVecJson != null && !lostVecJson.isEmpty())
                    ? objectMapper.readValue(lostVecJson, new TypeReference<List<Double>>() {})
                    : Collections.emptyList();
            List<Double> foundVec = (foundVecJson != null && !foundVecJson.isEmpty())
                    ? objectMapper.readValue(foundVecJson, new TypeReference<List<Double>>() {})
                    : Collections.emptyList();

            Map<String, Object> payload = new HashMap<>();
            payload.put("lost_embedding", lostVec);
            payload.put("found_embedding", foundVec);
            payload.put("lost_text", lostText);
            payload.put("found_text", foundText);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);

            HttpEntity> entity = new HttpEntity<>(payload, headers);
            ResponseEntity response = restTemplate.postForEntity(
                    aiServiceUrl + "/compare", entity, Map.class);

            return response.getBody();
        } catch (Exception e) {
            System.err.println("AI Comparison failed: " + e.getMessage());
            return Collections.emptyMap();
        }
    }
}