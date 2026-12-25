export interface PackingCategory {
  name: string;
  items: string[];
}

export interface PackingListData {
  summary: string;
  categories: PackingCategory[];
}

export interface TripRecord {
  id: number;
  destination: string;
  startDate: string;
  endDate: string;
  tripType: string;
  weatherSummary: string;
  packingList: string; // JSON string from backend
  createdAt: string;
}