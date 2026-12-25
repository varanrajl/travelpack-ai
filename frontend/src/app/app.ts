import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterOutlet } from '@angular/router';
import { Subject, Subscription, from, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { TripService } from './services/trip.service';
import { PackingListData, TripRecord } from './models/trip.model';

export interface CitySuggestion {
  name: string;
  admin1?: string;
  country?: string;
}

@Component({
  imports: [RouterOutlet, FormsModule],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit, OnDestroy {
  private readonly tripService = inject(TripService);

  private readonly loadingMessages = [
    'Fetching live weather forecast...',
    'Analyzing destination climate & trip type...',
    'Building your smart packing checklist with AI...',
    'Almost ready! Organizing categories...',
  ];
  private loadingTimer: ReturnType<typeof setInterval> | null = null;
  private readonly destinationInput$ = new Subject<string>();
  private suggestionSub: Subscription | null = null;

  protected readonly title = signal('TravelPack AI');
  protected readonly loading = signal(false);
  protected readonly loadingMessage = signal(this.loadingMessages[0]);
  protected readonly error = signal('');
  protected readonly trips = signal<TripRecord[]>([]);
  protected readonly selectedTrip = signal<TripRecord | null>(null);
  protected readonly checkedItems = signal<Record<string, boolean>>({});
  protected readonly destinationSuggestions = signal<CitySuggestion[]>([]);
  protected readonly showSuggestions = signal(false);

  destination = 'Ooty';
  startDate = '2026-12-28';
  endDate = '2026-12-31';
  tripType = 'Leisure';

  today = new Date().toISOString().split('T')[0];

  ngOnInit(): void {
    this.loadTrips();
    this.initDestinationAutocomplete();
  }

  ngOnDestroy(): void {
    this.stopLoadingMessages();
    this.suggestionSub?.unsubscribe();
  }

  onDestinationInput(value: string): void {
    this.destination = value;
    this.destinationInput$.next(value);
  }

  selectSuggestion(city: CitySuggestion): void {
    this.destination = city.name;
    this.destinationSuggestions.set([]);
    this.showSuggestions.set(false);
  }

  onDestinationFocus(): void {
    if (this.destinationSuggestions().length > 0) {
      this.showSuggestions.set(true);
    }
  }

  hideSuggestionsDelayed(): void {
    setTimeout(() => {
      this.showSuggestions.set(false);
    }, 150);
  }

  loadTrips(): void {
    this.error.set('');
    this.tripService.getTrips().subscribe({
      next: (data) => {
        this.trips.set(data);
        if (data.length > 0 && !this.selectedTrip()) {
          this.selectTrip(data[0]);
        }
      },
      error: () => {
        this.error.set('Failed to load saved trips.');
      },
    });
  }

  generate(): void {
    this.showSuggestions.set(false);
    this.loading.set(true);
    this.error.set('');
    this.startLoadingMessages();

    this.tripService
      .generateTrip({
        destination: this.destination,
        startDate: this.startDate,
        endDate: this.endDate,
        tripType: this.tripType,
      })
      .subscribe({
        next: (trip) => {
          this.selectedTrip.set(trip);
          this.checkedItems.set({});
          this.trips.update((current) => [trip, ...current]);
          this.stopLoadingMessages();
          this.loading.set(false);
        },
        error: () => {
          this.error.set('Failed to generate packing list.');
          this.stopLoadingMessages();
          this.loading.set(false);
        },
      });
  }

  selectTrip(trip: TripRecord): void {
    this.selectedTrip.set(trip);
    this.loadChecksForTrip(trip.id);
  }

  deleteTrip(tripId: number, event: Event): void {
    event.stopPropagation();
    this.error.set('');

    this.tripService.deleteTrip(tripId).subscribe({
      next: () => {
        localStorage.removeItem(`travelpack_checks_${tripId}`);
        const remaining = this.trips().filter((t) => t.id !== tripId);
        this.trips.set(remaining);

        if (this.selectedTrip()?.id === tripId) {
          if (remaining.length > 0) {
            this.selectTrip(remaining[0]);
          } else {
            this.selectedTrip.set(null);
            this.checkedItems.set({});
          }
        }
      },
      error: () => {
        this.error.set('Failed to delete trip.');
      },
    });
  }

  toggleItem(tripId: number, categoryName: string, item: string): void {
    const key = `${categoryName}::${item}`;
    const updated = { ...this.checkedItems(), [key]: !this.checkedItems()[key] };
    this.checkedItems.set(updated);
    localStorage.setItem(`travelpack_checks_${tripId}`, JSON.stringify(updated));
  }

  isItemChecked(categoryName: string, item: string): boolean {
    return !!this.checkedItems()[`${categoryName}::${item}`];
  }

  parsePackingList(raw: string): PackingListData | null {
    try {
      return JSON.parse(raw) as PackingListData;
    } catch {
      return null;
    }
  }

  private initDestinationAutocomplete(): void {
    this.suggestionSub = this.destinationInput$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((query) => {
          const trimmed = query.trim();
          if (trimmed.length < 2) {
            return of([] as CitySuggestion[]);
          }
          const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=5&language=en&format=json`;
          return from(
            fetch(url)
              .then((res) => res.json())
              .then((data: { results?: CitySuggestion[] }) => data.results ?? [])
          ).pipe(catchError(() => of([] as CitySuggestion[])));
        })
      )
      .subscribe((results) => {
        this.destinationSuggestions.set(results);
        this.showSuggestions.set(results.length > 0);
      });
  }

  private startLoadingMessages(): void {
    this.stopLoadingMessages();
    let index = 0;
    this.loadingMessage.set(this.loadingMessages[0]);
    this.loadingTimer = setInterval(() => {
      index = (index + 1) % this.loadingMessages.length;
      this.loadingMessage.set(this.loadingMessages[index]);
    }, 2200);
  }

  private stopLoadingMessages(): void {
    if (this.loadingTimer !== null) {
      clearInterval(this.loadingTimer);
      this.loadingTimer = null;
    }
  }

  private loadChecksForTrip(tripId: number): void {
    try {
      const raw = localStorage.getItem(`travelpack_checks_${tripId}`);
      this.checkedItems.set(raw ? JSON.parse(raw) : {});
    } catch {
      this.checkedItems.set({});
    }
  }
}