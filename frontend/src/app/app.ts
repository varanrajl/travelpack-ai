import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterOutlet } from '@angular/router';
import { TripService } from './services/trip.service';
import { PackingListData, TripRecord } from './models/trip.model';

@Component({
  imports: [RouterOutlet, FormsModule],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit {
  private readonly tripService = inject(TripService);

  protected readonly title = signal('TravelPack AI');
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly trips = signal<TripRecord[]>([]);
  protected readonly selectedTrip = signal<TripRecord | null>(null);
  protected readonly checkedItems = signal<Record<string, boolean>>({});

  destination = 'Ooty';
  startDate = '2026-12-28';
  endDate = '2026-12-31';
  tripType = 'Leisure';

  ngOnInit(): void {
    this.loadTrips();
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
    this.loading.set(true);
    this.error.set('');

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
          this.loading.set(false);
        },
        error: () => {
          this.error.set('Failed to generate packing list.');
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

  private loadChecksForTrip(tripId: number): void {
    try {
      const raw = localStorage.getItem(`travelpack_checks_${tripId}`);
      this.checkedItems.set(raw ? JSON.parse(raw) : {});
    } catch {
      this.checkedItems.set({});
    }
  }
}