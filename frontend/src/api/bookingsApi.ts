import { BookingItem } from '../types/api';
import { apiClient } from './client';

export async function bookTickets(
  eventId: string,
  tickets: number,
  idempotencyKey?: string,
): Promise<BookingItem> {
  const { data } = await apiClient.post<{ booking: BookingItem }>(
    `/events/${eventId}/book`,
    { tickets },
    idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined,
  );
  return data.booking;
}

export async function fetchMyBookings(): Promise<BookingItem[]> {
  const { data } = await apiClient.get<{ bookings: BookingItem[] }>('/bookings/me');
  return data.bookings;
}

export async function cancelBooking(bookingId: string): Promise<BookingItem> {
  const { data } = await apiClient.post<{ booking: BookingItem }>(`/bookings/${bookingId}/cancel`);
  return data.booking;
}
