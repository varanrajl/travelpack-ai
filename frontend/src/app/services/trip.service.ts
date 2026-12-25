import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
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
  private readonly clientIdStorageKey = 'travelpack_client_id';

  constructor(private http: HttpClient) {}

  private getClientId(): string {
    let clientId = localStorage.getItem(this.clientIdStorageKey);
    if (!clientId) {
      clientId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).substring(2, 12)}`;
      localStorage.setItem(this.clientIdStorageKey, clientId);
    }
    return clientId;
  }

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      'X-Client-Id': this.getClientId()
    });
  }

  generateTrip(payload: GenerateTripPayload): Observable<TripRecord> {
    return this.http.post<TripRecord>(`${this.baseUrl}/generate`, payload, {
      headers: this.getHeaders()
    });
  }

  getTrips(): Observable<TripRecord[]> {
    return this.http.get<TripRecord[]>(this.baseUrl, {
      headers: this.getHeaders()
    });
  }

  deleteTrip(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`, {
      headers: this.getHeaders()
    });
  }
}