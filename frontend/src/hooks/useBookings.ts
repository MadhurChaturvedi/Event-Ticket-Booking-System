import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookTickets, cancelBooking, fetchMyBookings } from '../api/bookingsApi';
import { BookingItem } from '../types/api';

export function useMyBookingsQuery() {
  return useQuery({
    queryKey: ['bookings', 'me'],
    queryFn: fetchMyBookings,
  });
}

export function useBookTicketsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      eventId,
      tickets,
      idempotencyKey,
    }: {
      eventId: string;
      tickets: number;
      idempotencyKey?: string;
    }) => bookTickets(eventId, tickets, idempotencyKey),
    onSuccess: (newBooking) => {
      qc.setQueryData<BookingItem[]>(['bookings', 'me'], (previous) => {
        if (!previous) return [newBooking];
        if (previous.some((b) => b.id === newBooking.id)) return previous;
        return [newBooking, ...previous];
      });
      void qc.invalidateQueries({ queryKey: ['events'] });
      void qc.invalidateQueries({ queryKey: ['bookings', 'me'] });
    },
  });
}

export function useCancelBookingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => cancelBooking(bookingId),
    onMutate: async (bookingId) => {
      await qc.cancelQueries({ queryKey: ['bookings', 'me'] });
      const previous = qc.getQueryData<BookingItem[]>(['bookings', 'me']);
      if (previous) {
        qc.setQueryData<BookingItem[]>(
          ['bookings', 'me'],
          previous.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  status: 'cancelled',
                  canCancel: false,
                  cancelledAt: new Date().toISOString(),
                }
              : b,
          ),
        );
      }
      return { previous };
    },
    onError: (_err, _bookingId, context) => {
      if (context?.previous) {
        qc.setQueryData(['bookings', 'me'], context.previous);
      }
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['bookings', 'me'] });
      void qc.invalidateQueries({ queryKey: ['events'] });
    },
  });
}
