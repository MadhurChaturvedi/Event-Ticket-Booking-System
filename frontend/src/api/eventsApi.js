import { apiClient } from './client';
export async function fetchUpcomingEvents(page = 1, limit = 12) {
  const { data } = await apiClient.get('/events', {
    params: { page, limit },
  });
  return data;
}
export async function searchEvents(params) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
  );
  const { data } = await apiClient.get('/events/search', {
    params: cleanParams,
  });
  return data;
}
export async function createEvent(payload) {
  const { data } = await apiClient.post('/events', payload);
  return data.event;
}
export async function updateEvent(id, payload) {
  const { data } = await apiClient.put(`/events/${id}`, payload);
  return data.event;
}
export async function deleteEvent(id) {
  await apiClient.delete(`/events/${id}`);
}
export async function addEventSeats(id, seats) {
  const { data } = await apiClient.post(`/events/${id}/add-seats`, {
    seats,
  });
  return data.event;
}
