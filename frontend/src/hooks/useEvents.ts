import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addEventSeats,
  createEvent,
  CreateEventPayload,
  deleteEvent,
  EventSearchParams,
  fetchUpcomingEvents,
  searchEvents,
  updateEvent,
  UpdateEventPayload,
} from '../api/eventsApi';

function hasActiveFilters(params: EventSearchParams): boolean {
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

export function useEventsQuery(params: EventSearchParams) {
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
    mutationFn: (payload: CreateEventPayload) => createEvent(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

export function useUpdateEventMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateEventPayload }) =>
      updateEvent(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

export function useDeleteEventMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteEvent(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

export function useAddSeatsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) => addEventSeats(id, seats),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['events'] });
    },
  });
}
