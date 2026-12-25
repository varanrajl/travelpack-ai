package com.travelpack.demo.controller;

import com.travelpack.demo.entity.Trip;
import com.travelpack.demo.repository.TripRepository;
import com.travelpack.demo.service.GeminiService;
import com.travelpack.demo.service.WeatherService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/trips")
@CrossOrigin(
        origins = {
                "http://localhost:4200",
                "https://varan-travelpack-ai.vercel.app"
        },
        allowedHeaders = "*"
)
public class TripController {

    private final TripRepository tripRepository;
    private final WeatherService weatherService;
    private final GeminiService GeminiService;

    public TripController(
            TripRepository tripRepository,
            WeatherService weatherService,
            GeminiService geminiService
    ) {
        this.tripRepository = tripRepository;
        this.weatherService = weatherService;
        this.GeminiService = geminiService;
    }

    public record CreateTripRequest(
            String destination,
            LocalDate startDate,
            LocalDate endDate,
            String tripType
    ) {}

    @GetMapping
    public List<Trip> getAllTrips(@RequestHeader("X-Client-Id") String clientId) {
        return tripRepository.findByClientIdOrderByCreatedAtDesc(clientId);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Trip> getTripById(
            @PathVariable Long id,
            @RequestHeader("X-Client-Id") String clientId
    ) {
        return tripRepository.findById(id)
                .filter(trip -> clientId.equals(trip.getClientId()))
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/generate")
    public Trip generateAndSaveTrip(
            @RequestHeader("X-Client-Id") String clientId,
            @RequestBody CreateTripRequest request
    ) {
        String tripType = (request.tripType() == null || request.tripType().isBlank())
                ? "Leisure"
                : request.tripType();

        String weatherSummary = weatherService.getWeatherSummary(
                request.destination(),
                request.startDate(),
                request.endDate()
        );

        String packingList = GeminiService.generatePackingList(
                request.destination(),
                request.startDate(),
                request.endDate(),
                tripType,
                weatherSummary
        );

        Trip trip = new Trip();
        trip.setClientId(clientId);
        trip.setDestination(request.destination());
        trip.setStartDate(request.startDate());
        trip.setEndDate(request.endDate());
        trip.setTripType(tripType);
        trip.setWeatherSummary(weatherSummary);
        trip.setPackingList(packingList);

        return tripRepository.save(trip);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTrip(
            @PathVariable Long id,
            @RequestHeader("X-Client-Id") String clientId
    ) {
        return tripRepository.findById(id)
                .filter(trip -> clientId.equals(trip.getClientId()))
                .map(trip -> {
                    tripRepository.delete(trip);
                    return ResponseEntity.noContent().<Void>build();
                })
                .orElse(ResponseEntity.notFound().build());
    }
}