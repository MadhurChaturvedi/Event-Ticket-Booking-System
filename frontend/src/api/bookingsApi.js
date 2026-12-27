import { apiClient } from './client';
export async function bookTickets(eventId, tickets, idempotencyKey) {
  const { data } = await apiClient.post(
    `/events/${eventId}/book`,
    { tickets },
    idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined,
  );
  return data.booking;
}
export async function fetchMyBookings() {
  const { data } = await apiClient.get('/bookings/me');
  return data.bookings;
}
export async function cancelBooking(bookingId) {
  const { data } = await apiClient.post(`/bookings/${bookingId}/cancel`);
  return data.booking;
}
