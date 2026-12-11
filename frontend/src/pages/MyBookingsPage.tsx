import { Calendar, MapPin, Ticket } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import { CancelConfirmDialog } from '../components/bookings/CancelConfirmDialog';
import { useToast } from '../components/layout/ToastProvider';
import { useCancelBookingMutation, useMyBookingsQuery } from '../hooks/useBookings';
import { BookingItem } from '../types/api';
import { formatEventDate, formatPrice } from '../utils/formatters';

export function MyBookingsPage() {
  const { data: bookings, isLoading, isError } = useMyBookingsQuery();
  const cancelMutation = useCancelBookingMutation();
  const { showToast } = useToast();
  const [confirmTarget, setConfirmTarget] = useState<BookingItem | null>(null);

  const handleConfirmCancel = async () => {
    if (!confirmTarget) return;
    try {
      await cancelMutation.mutateAsync(confirmTarget.id);
      showToast(`Cancelled booking for ${confirmTarget.event.name}`);
      setConfirmTarget(null);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not cancel booking'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">My bookings</h1>
        <p className="mt-1 text-sm text-ink-muted">
          View your confirmed passes, price snapshots, and manage cancellations before showtime.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4" role="status" aria-label="Loading bookings">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-md border border-hairline-soft bg-surface-soft"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-md border border-danger/30 bg-danger-tint p-6 text-sm text-danger">
          Could not load your bookings. Please refresh and try again.
        </div>
      ) : !bookings || bookings.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-md border border-hairline-soft bg-surface-soft px-6 py-16 text-center">
          <Ticket className="h-8 w-8 text-ink-muted" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-ink">No bookings yet</h2>
          <p className="mt-1 text-sm text-ink-muted">
            When you reserve seats for an event, your tickets will appear here.
          </p>
          <Link
            to="/"
            className="mt-5 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-active"
          >
            Explore events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const isConfirmed = booking.status === 'confirmed';
            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-md border border-hairline-soft bg-surface-canvas p-5 shadow-card sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        isConfirmed
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-surface-strong text-ink-muted'
                      }`}
                    >
                      {isConfirmed ? 'Confirmed' : 'Cancelled'}
                    </span>
                    <span className="font-mono text-xs font-semibold text-ink-muted">
                      {booking.event.eventCode}
                    </span>
                    <span className="text-xs text-ink-soft">
                      Booked {formatEventDate(booking.bookedAt)}
                    </span>
                  </div>

                  <h2 className="text-lg font-semibold text-ink">{booking.event.name}</h2>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-ink-soft" aria-hidden="true" />
                      {booking.event.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-ink-soft" aria-hidden="true" />
                      {formatEventDate(booking.event.dateTime)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-6 border-t border-hairline-soft pt-4 sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <p className="text-sm font-medium text-ink">
                      {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} &times;{' '}
                      {formatPrice(booking.unitPrice)}
                    </p>
                    <p className="text-lg font-bold text-ink">{formatPrice(booking.totalPrice)}</p>
                  </div>

                  {booking.canCancel && (
                    <button
                      type="button"
                      onClick={() => setConfirmTarget(booking)}
                      className="rounded-sm border border-danger/40 px-4 py-2 text-sm font-semibold text-danger transition hover:bg-danger-tint"
                    >
                      Cancel booking
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <CancelConfirmDialog
        booking={confirmTarget}
        isPending={cancelMutation.isPending}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
