import { EventCategory, EventItem, EventsListResponse } from '../types/api';
import { apiClient } from './client';

export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: EventCategory | '';
  dateFrom?: string;
  dateTo?: string;
  priceMin?: string;
  priceMax?: string;
  page?: number;
  limit?: number;
}

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
}

export type UpdateEventPayload = Partial<Omit<CreateEventPayload, 'totalSeats'>>;

export async function fetchUpcomingEvents(page = 1, limit = 12): Promise<EventsListResponse> {
  const { data } = await apiClient.get<EventsListResponse>('/events', {
    params: { page, limit },
  });
  return data;
}

export async function searchEvents(params: EventSearchParams): Promise<EventsListResponse> {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
  );
  const { data } = await apiClient.get<EventsListResponse>('/events/search', {
    params: cleanParams,
  });
  return data;
}

export async function createEvent(payload: CreateEventPayload): Promise<EventItem> {
  const { data } = await apiClient.post<{ event: EventItem }>('/events', payload);
  return data.event;
}

export async function updateEvent(id: string, payload: UpdateEventPayload): Promise<EventItem> {
  const { data } = await apiClient.put<{ event: EventItem }>(`/events/${id}`, payload);
  return data.event;
}

export async function deleteEvent(id: string): Promise<void> {
  await apiClient.delete(`/events/${id}`);
}

export async function addEventSeats(id: string, seats: number): Promise<EventItem> {
  const { data } = await apiClient.post<{ event: EventItem }>(`/events/${id}/add-seats`, {
    seats,
  });
  return data.event;
}
