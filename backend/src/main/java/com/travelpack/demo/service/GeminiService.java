package com.travelpack.demo.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Service
public class GeminiService {

    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final String apiKey;

    public GeminiService(
            ObjectMapper objectMapper,
            @Value("${gemini.api.key:}") String apiKey
    ) {
        this.restClient = RestClient.create();
        this.objectMapper = objectMapper;
        this.apiKey = apiKey;
    }

    public String generatePackingList(
            String destination,
            LocalDate startDate,
            LocalDate endDate,
            String tripType,
            String weatherSummary
    ) {
        if (apiKey == null || apiKey.isBlank()) {
            return fallbackPackingList(destination, tripType, weatherSummary);
        }

        String prompt = """
                You are a travel packing assistant.
                Destination: %s
                Dates: %s to %s
                Trip Type: %s
                Weather: %s

                Return a clean JSON object with keys:
- "summary": short 1-sentence packing note
- "categories": array of objects, each having "name" and "items" (array of strings)
                Keep it practical and concise.
                """.formatted(destination, startDate, endDate, tripType, weatherSummary);

        Map<String, Object> body = Map.of(
                "contents", List.of(
                        Map.of("parts", List.of(Map.of("text", prompt)))
                )
        );

        try {
            JsonNode response = restClient.post()
                    .uri("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);

            JsonNode textNode = response
                    .path("candidates")
                    .path(0)
                    .path("content")
                    .path("parts")
                    .path(0)
                    .path("text");

            String text = textNode.asString("");
            if (text.isBlank()) {
                return fallbackPackingList(destination, tripType, weatherSummary);
            }

            String cleaned = text.replaceAll("(?s)^```json\\s*", "")
                                 .replaceAll("(?s)^```\\s*", "")
                                 .replaceAll("(?s)\\s*```$", "")
                                 .trim();
            return cleaned;
        } catch (Exception ex) {
            System.err.println("GEMINI API ERROR: " + ex.getMessage());
            return fallbackPackingList(destination, tripType, weatherSummary);
        }
    }

    private String fallbackPackingList(String destination, String tripType, String weatherSummary) {
        try {
            Map<String, Object> fallback = Map.of(
                    "summary", "Fallback checklist for " + destination + " (" + weatherSummary + ")",
                    "categories", List.of(
                            Map.of("name", "Essentials", "items", List.of("ID/Passport", "Chargers", "Medications", "Cash/Cards")),
                            Map.of("name", "Clothing", "items", List.of("Weather-appropriate outfits", "Comfortable footwear", "Light layer")),
                            Map.of("name", "Trip Specific (" + tripType + ")", "items", List.of("Daypack", "Reusable water bottle"))
                    )
            );
            return objectMapper.writeValueAsString(fallback);
        } catch (Exception e) {
            return "{\"summary\":\"Basic packing list\",\"categories\":[]}";
        }
    }
}