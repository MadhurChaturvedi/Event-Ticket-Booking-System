import { jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime';
import { Minus, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { extractApiErrorMessage } from '../../api/client';
import { useBookTicketsMutation } from '../../hooks/useBookings';
import { MAX_TICKETS_PER_EVENT } from '../../types/api';
import {
  computeLiveTotal,
  formatEventDate,
  formatPrice,
  isEventStarted,
} from '../../utils/formatters';
import { useToast } from '../layout/ToastProvider';
function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
export function BookingModal({ event, alreadyBookedCount = 0, onClose }) {
  const [tickets, setTickets] = useState(1);
  const [errorMsg, setErrorMsg] = useState(null);
  const idempotencyKeyRef = useRef('');
  const bookMutation = useBookTicketsMutation();
  const { reset: resetBookMutation } = bookMutation;
  const { showToast } = useToast();
  const remainingQuota = Math.max(0, MAX_TICKETS_PER_EVENT - alreadyBookedCount);
  const maxBookable = event ? Math.max(1, Math.min(event.seatsAvailable, remainingQuota)) : 1;
  useEffect(() => {
    if (event) {
      setTickets(1);
      setErrorMsg(null);
      resetBookMutation();
      idempotencyKeyRef.current = generateIdempotencyKey();
    }
  }, [event?.id, resetBookMutation]);
  useEffect(() => {
    if (event) {
      idempotencyKeyRef.current = generateIdempotencyKey();
      setTickets((prev) => Math.min(Math.max(1, prev), maxBookable));
    }
  }, [tickets, maxBookable, event]);
  useEffect(() => {
    if (!event) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [event, onClose]);
  if (!event) return null;
  const started = isEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const limitReached = remainingQuota <= 0;
  const cannotBook =
    started ||
    soldOut ||
    limitReached ||
    tickets > maxBookable ||
    tickets > MAX_TICKETS_PER_EVENT ||
    bookMutation.isPending;
  const liveTotal = computeLiveTotal(event.ticketPrice, tickets);
  let submitLabel = 'Confirm booking';
  if (started) submitLabel = 'Event started';
  else if (soldOut) submitLabel = 'Sold out';
  else if (limitReached)
    submitLabel = `Limit reached (${MAX_TICKETS_PER_EVENT}/${MAX_TICKETS_PER_EVENT})`;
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
  return _jsx('div', {
    className: 'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4',
    onClick: (e) => {
      if (e.target === e.currentTarget) onClose();
    },
    children: _jsxs('div', {
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'booking-modal-title',
      className:
        'w-full max-w-md rounded-lg border border-hairline bg-surface-canvas p-6 shadow-modal',
      children: [
        _jsxs('div', {
          className: 'flex items-start justify-between gap-4 border-b border-hairline-soft pb-4',
          children: [
            _jsxs('div', {
              children: [
                _jsx('p', {
                  className:
                    'font-mono text-xs font-semibold uppercase tracking-wide text-ink-muted',
                  children: event.eventCode,
                }),
                _jsx('h2', {
                  id: 'booking-modal-title',
                  className: 'mt-1 text-lg font-semibold text-ink',
                  children: event.name,
                }),
                _jsxs('p', {
                  className: 'mt-1 text-sm text-ink-muted',
                  children: [event.venue, ' \u00B7 ', formatEventDate(event.dateTime)],
                }),
              ],
            }),
            _jsx('button', {
              type: 'button',
              onClick: onClose,
              'aria-label': 'Close booking dialog',
              className: 'rounded-sm p-1.5 text-ink-muted hover:bg-surface-strong hover:text-ink',
              children: _jsx(X, { className: 'h-5 w-5' }),
            }),
          ],
        }),
        _jsxs('div', {
          className: 'mt-5 space-y-5',
          children: [
            limitReached &&
              _jsxs('div', {
                role: 'status',
                className:
                  'rounded-sm border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800',
                children: [
                  'You have already booked the maximum of ',
                  MAX_TICKETS_PER_EVENT,
                  ' tickets for this event.',
                ],
              }),
            errorMsg &&
              _jsx('div', {
                role: 'alert',
                className:
                  'rounded-sm border border-danger/30 bg-danger-tint px-3.5 py-2.5 text-sm text-danger',
                children: errorMsg,
              }),
            _jsxs('div', {
              className: 'flex items-center justify-between gap-3',
              children: [
                _jsxs('div', {
                  children: [
                    _jsx('p', { className: 'text-sm font-medium text-ink', children: 'Tickets' }),
                    _jsxs('p', {
                      className: 'text-xs text-ink-muted',
                      children: [
                        event.seatsAvailable,
                        ' seat(s) left \u00B7 ',
                        formatPrice(event.ticketPrice),
                        ' each',
                      ],
                    }),
                    _jsxs('p', {
                      className: 'mt-0.5 text-xs text-ink-soft',
                      children: [
                        'Max ',
                        MAX_TICKETS_PER_EVENT,
                        ' tickets per user',
                        alreadyBookedCount > 0 ? ` (${alreadyBookedCount} already booked)` : '',
                      ],
                    }),
                  ],
                }),
                _jsxs('div', {
                  className: 'flex items-center gap-3',
                  children: [
                    _jsx('button', {
                      type: 'button',
                      'aria-label': 'Decrease ticket quantity',
                      disabled: tickets <= 1 || soldOut || started || limitReached,
                      onClick: () => setTickets((t) => Math.max(1, t - 1)),
                      className:
                        'flex h-8 w-8 items-center justify-center rounded-sm border border-hairline text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:opacity-40',
                      children: _jsx(Minus, { className: 'h-4 w-4' }),
                    }),
                    _jsx('span', {
                      'aria-live': 'polite',
                      'data-testid': 'ticket-quantity',
                      className: 'w-8 text-center text-sm font-semibold text-ink',
                      children: tickets,
                    }),
                    _jsx('button', {
                      type: 'button',
                      'aria-label': 'Increase ticket quantity',
                      disabled: tickets >= maxBookable || soldOut || started || limitReached,
                      onClick: () => setTickets((t) => Math.min(maxBookable, t + 1)),
                      className:
                        'flex h-8 w-8 items-center justify-center rounded-sm border border-hairline text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:opacity-40',
                      children: _jsx(Plus, { className: 'h-4 w-4' }),
                    }),
                  ],
                }),
              ],
            }),
            _jsxs('div', {
              className:
                'flex items-center justify-between rounded-sm border border-hairline-soft bg-surface-soft px-4 py-3',
              children: [
                _jsx('span', {
                  className: 'text-sm font-medium text-ink-body',
                  children: 'Total amount',
                }),
                _jsx('span', {
                  'data-testid': 'booking-total',
                  className: 'text-lg font-semibold text-ink',
                  children: formatPrice(liveTotal),
                }),
              ],
            }),
            _jsxs('div', {
              className: 'flex items-center justify-end gap-3 pt-1',
              children: [
                _jsx('button', {
                  type: 'button',
                  onClick: onClose,
                  className:
                    'h-10 rounded-sm border border-hairline px-4 text-sm font-medium text-ink hover:bg-surface-soft',
                  children: 'Cancel',
                }),
                _jsx('button', {
                  type: 'button',
                  disabled: cannotBook,
                  onClick: handleConfirm,
                  className:
                    'h-10 rounded-sm bg-brand px-5 text-sm font-medium text-white transition hover:bg-brand-active disabled:cursor-not-allowed disabled:bg-brand-disabled disabled:text-ink-muted',
                  children: submitLabel,
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  });
}
