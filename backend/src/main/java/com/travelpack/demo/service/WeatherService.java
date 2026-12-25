package com.travelpack.demo.service;

import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;

import java.time.LocalDate;

@Service
public class WeatherService {

    private final RestClient restClient;

    public WeatherService() {
        this.restClient = RestClient.create();
    }

    public String getWeatherSummary(String destination, LocalDate startDate, LocalDate endDate) {
        try {
            JsonNode geoResponse = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .scheme("https")
                            .host("geocoding-api.open-meteo.com")
                            .path("/v1/search")
                            .queryParam("name", destination)
                            .queryParam("count", 1)
                            .build())
                    .retrieve()
                    .body(JsonNode.class);

            if (geoResponse == null || !geoResponse.has("results") || geoResponse.get("results").isEmpty()) {
                return "Weather forecast unavailable for " + destination + " (location not found).";
            }

            JsonNode location = geoResponse.get("results").get(0);
            double lat = location.get("latitude").asDouble();
            double lon = location.get("longitude").asDouble();
            String resolvedName = location.path("name").asString(destination);

            JsonNode forecastResponse = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .scheme("https")
                            .host("api.open-meteo.com")
                            .path("/v1/forecast")
                            .queryParam("latitude", lat)
                            .queryParam("longitude", lon)
                            .queryParam("daily", "temperature_2m_max,temperature_2m_min,precipitation_sum")
                            .queryParam("start_date", startDate.toString())
                            .queryParam("end_date", endDate.toString())
                            .queryParam("timezone", "auto")
                            .build())
                    .retrieve()
                    .body(JsonNode.class);

            if (forecastResponse == null || !forecastResponse.has("daily")) {
                return "Weather forecast unavailable for " + resolvedName + ".";
            }

            JsonNode daily = forecastResponse.get("daily");
            JsonNode maxTemps = daily.path("temperature_2m_max");
            JsonNode minTemps = daily.path("temperature_2m_min");
            JsonNode rain = daily.path("precipitation_sum");

            double avgMax = average(maxTemps);
            double avgMin = average(minTemps);
            double totalRain = sum(rain);

            return String.format(
                    "%s (%s to %s): Avg Min %.1f°C, Avg Max %.1f°C, Total Rain %.1f mm.",
                    resolvedName, startDate, endDate, avgMin, avgMax, totalRain
            );
        } catch (Exception ex) {
            return "Weather lookup failed for " + destination + ": " + ex.getMessage();
        }
    }

    private double average(JsonNode arr) {
        if (arr == null || !arr.isArray() || arr.isEmpty()) return 0.0;
        double total = 0.0;
        int count = 0;
        for (JsonNode node : arr) {
            if (!node.isNull()) {
                total += node.asDouble();
                count++;
            }
        }
        return count == 0 ? 0.0 : total / count;
    }

    private double sum(JsonNode arr) {
        if (arr == null || !arr.isArray() || arr.isEmpty()) return 0.0;
        double total = 0.0;
        for (JsonNode node : arr) {
            if (!node.isNull()) {
                total += node.asDouble();
            }
        }
        return total;
    }
}