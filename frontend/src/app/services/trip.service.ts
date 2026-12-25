import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { TripRecord } from '../models/trip.model';
import { environment } from '../environments/environment';

export interface GenerateTripPayload {
  destination: string;
  startDate: string;
  endDate: string;
  tripType: string;
}

@Injectable({ providedIn: 'root' })
export class TripService {
  private readonly baseUrl = environment.apiBaseUrl;

  constructor(private http: HttpClient) {}

  generateTrip(payload: GenerateTripPayload): Observable<TripRecord> {
    return this.http.post<TripRecord>(`${this.baseUrl}/generate`, payload);
  }

  getTrips(): Observable<TripRecord[]> {
    return this.http.get<TripRecord[]>(this.baseUrl);
  }

  deleteTrip(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}