import { Minus, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { extractApiErrorMessage } from '../../api/client';
import { useBookTicketsMutation } from '../../hooks/useBookings';
import { EventItem } from '../../types/api';
import {
  computeLiveTotal,
  formatEventDate,
  formatPrice,
  isEventStarted,
} from '../../utils/formatters';
import { useToast } from '../layout/ToastProvider';

interface BookingModalProps {
  event: EventItem | null;
  onClose: () => void;
}

export function BookingModal({ event, onClose }: BookingModalProps) {
  const [tickets, setTickets] = useState(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>('');
  const bookMutation = useBookTicketsMutation();
  const { showToast } = useToast();

  useEffect(() => {
    if (event) {
      setTickets(1);
      setErrorMsg(null);
      idempotencyKeyRef.current =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
    }
  }, [event]);

  useEffect(() => {
    if (!event) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [event, onClose]);

  if (!event) return null;

  const started = isEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const maxSeats = Math.max(1, event.seatsAvailable);
  const cannotBook = started || soldOut || bookMutation.isPending;
  const liveTotal = computeLiveTotal(event.ticketPrice, tickets);

  let submitLabel = 'Confirm booking';
  if (started) submitLabel = 'Event started';
  else if (soldOut) submitLabel = 'Sold out';
  else if (bookMutation.isPending) submitLabel = 'Booking...';

  const handleConfirm = async () => {
    setErrorMsg(null);
    try {
      const booking = await bookMutation.mutateAsync({
        eventId: event.id,
        tickets,
        idempotencyKey: idempotencyKeyRef.current,
      });
      showToast(`Confirmed ${booking.tickets} ticket(s) for ${event.name}`);
      onClose();
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Could not complete booking'));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="w-full max-w-md rounded-lg bg-surface-canvas p-6 shadow-modal"
      >
        <div className="flex items-start justify-between gap-4 border-b border-hairline-soft pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand">
              {event.eventCode}
            </p>
            <h2 id="booking-modal-title" className="mt-0.5 text-xl font-semibold text-ink">
              {event.name}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {event.venue} &middot; {formatEventDate(event.dateTime)}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-full p-2 text-ink-muted hover:bg-surface-strong hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-sm border border-danger/30 bg-danger-tint px-3.5 py-2.5 text-sm text-danger"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-ink">Tickets</p>
              <p className="text-xs text-ink-muted">
                {event.seatsAvailable} seat(s) available &middot; {formatPrice(event.ticketPrice)}{' '}
                each
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Decrease ticket quantity"
                disabled={tickets <= 1 || soldOut || started}
                onClick={() => setTickets((t) => Math.max(1, t - 1))}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>

              <span
                aria-live="polite"
                data-testid="ticket-quantity"
                className="w-8 text-center text-base font-semibold text-ink"
              >
                {tickets}
              </span>

              <button
                type="button"
                aria-label="Increase ticket quantity"
                disabled={tickets >= maxSeats || soldOut || started}
                onClick={() => setTickets((t) => Math.min(maxSeats, t + 1))}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-sm bg-surface-soft px-4 py-3">
            <span className="text-sm font-medium text-ink-body">Total amount</span>
            <span data-testid="booking-total" className="text-lg font-bold text-ink">
              {formatPrice(liveTotal)}
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-sm border border-hairline px-5 text-sm font-medium text-ink hover:border-ink"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={cannotBook}
              onClick={handleConfirm}
              className="h-11 rounded-sm bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-active disabled:cursor-not-allowed disabled:bg-brand-disabled"
            >
              {submitLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
