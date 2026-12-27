import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  fetchUpcomingEvents,
  searchEvents,
  updateEvent,
} from '../api/eventsApi';
function hasActiveFilters(params) {
  return Boolean(
    params.name ||
    params.venue ||
    params.category ||
    params.dateFrom ||
    params.dateTo ||
    params.priceMin ||
    params.priceMax,
  );
}
export function useEventsQuery(params) {
  return useQuery({
    queryKey: ['events', params],
    queryFn: () =>
      hasActiveFilters(params)
        ? searchEvents(params)
        : fetchUpcomingEvents(params.page ?? 1, params.limit ?? 12),
  });
}
export function useCreateEventMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => createEvent(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['events'] });
    },
  });
}
export function useUpdateEventMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => updateEvent(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['events'] });
    },
  });
}
export function useDeleteEventMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => deleteEvent(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['events'] });
    },
  });
}
export function useAddSeatsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, seats }) => addEventSeats(id, seats),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['events'] });
    },
  });
}
