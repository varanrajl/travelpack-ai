package com.travelpack.demo.repository;

import com.travelpack.demo.entity.Trip;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TripRepository extends JpaRepository<Trip, Long> {
    List<Trip> findAllByOrderByCreatedAtDesc();
    List<Trip> findByClientIdOrderByCreatedAtDesc(String clientId);
}