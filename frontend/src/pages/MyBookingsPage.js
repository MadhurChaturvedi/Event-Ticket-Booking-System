import { jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime';
import { Calendar, MapPin, Ticket } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import { CancelConfirmDialog } from '../components/bookings/CancelConfirmDialog';
import { useToast } from '../components/layout/ToastProvider';
import { useCancelBookingMutation, useMyBookingsQuery } from '../hooks/useBookings';
import { formatEventDate, formatPrice } from '../utils/formatters';
export function MyBookingsPage() {
  const { data: bookings, isLoading, isError } = useMyBookingsQuery();
  const cancelMutation = useCancelBookingMutation();
  const { showToast } = useToast();
  const [confirmTarget, setConfirmTarget] = useState(null);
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
  return _jsxs('div', {
    className: 'space-y-6',
    children: [
      _jsxs('div', {
        children: [
          _jsx('h1', {
            className: 'text-2xl font-bold tracking-tight text-ink sm:text-3xl',
            children: 'My bookings',
          }),
          _jsx('p', {
            className: 'mt-1 text-sm text-ink-muted',
            children:
              'View your confirmed passes, price snapshots, and manage cancellations before showtime.',
          }),
        ],
      }),
      isLoading
        ? _jsx('div', {
            className: 'space-y-4',
            role: 'status',
            'aria-label': 'Loading bookings',
            children: Array.from({ length: 3 }).map((_, i) =>
              _jsx(
                'div',
                {
                  className:
                    'h-32 animate-pulse rounded-md border border-hairline-soft bg-surface-soft',
                },
                i,
              ),
            ),
          })
        : isError
          ? _jsx('div', {
              className:
                'rounded-md border border-danger/30 bg-danger-tint p-6 text-sm text-danger',
              children: 'Could not load your bookings. Please refresh and try again.',
            })
          : !bookings || bookings.length === 0
            ? _jsxs('div', {
                className:
                  'flex flex-col items-center justify-center rounded-md border border-hairline-soft bg-surface-soft px-6 py-16 text-center',
                children: [
                  _jsx(Ticket, { className: 'h-8 w-8 text-ink-muted', 'aria-hidden': 'true' }),
                  _jsx('h2', {
                    className: 'mt-3 text-lg font-semibold text-ink',
                    children: 'No bookings yet',
                  }),
                  _jsx('p', {
                    className: 'mt-1 text-sm text-ink-muted',
                    children: 'When you reserve seats for an event, your tickets will appear here.',
                  }),
                  _jsx(Link, {
                    to: '/',
                    className:
                      'mt-5 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-active',
                    children: 'Explore events',
                  }),
                ],
              })
            : _jsx('div', {
                className: 'space-y-4',
                children: bookings.map((booking) => {
                  const isConfirmed = booking.status === 'confirmed';
                  return _jsxs(
                    'article',
                    {
                      className:
                        'flex flex-col justify-between gap-4 rounded-md border border-hairline-soft bg-surface-canvas p-5 shadow-card sm:flex-row sm:items-center',
                      children: [
                        _jsxs('div', {
                          className: 'space-y-2',
                          children: [
                            _jsxs('div', {
                              className: 'flex flex-wrap items-center gap-2.5',
                              children: [
                                _jsx('span', {
                                  className: `rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                    isConfirmed
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-surface-strong text-ink-muted'
                                  }`,
                                  children: isConfirmed ? 'Confirmed' : 'Cancelled',
                                }),
                                _jsx('span', {
                                  className: 'font-mono text-xs font-semibold text-ink-muted',
                                  children: booking.event.eventCode,
                                }),
                                _jsxs('span', {
                                  className: 'text-xs text-ink-soft',
                                  children: ['Booked ', formatEventDate(booking.bookedAt)],
                                }),
                              ],
                            }),
                            _jsx('h2', {
                              className: 'text-lg font-semibold text-ink',
                              children: booking.event.name,
                            }),
                            _jsxs('div', {
                              className: 'flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-muted',
                              children: [
                                _jsxs('span', {
                                  className: 'inline-flex items-center gap-1.5',
                                  children: [
                                    _jsx(MapPin, {
                                      className: 'h-4 w-4 text-ink-soft',
                                      'aria-hidden': 'true',
                                    }),
                                    booking.event.venue,
                                  ],
                                }),
                                _jsxs('span', {
                                  className: 'inline-flex items-center gap-1.5',
                                  children: [
                                    _jsx(Calendar, {
                                      className: 'h-4 w-4 text-ink-soft',
                                      'aria-hidden': 'true',
                                    }),
                                    formatEventDate(booking.event.dateTime),
                                  ],
                                }),
                              ],
                            }),
                          ],
                        }),
                        _jsxs('div', {
                          className:
                            'flex items-center justify-between gap-6 border-t border-hairline-soft pt-4 sm:border-t-0 sm:pt-0',
                          children: [
                            _jsxs('div', {
                              className: 'text-left sm:text-right',
                              children: [
                                _jsxs('p', {
                                  className: 'text-sm font-medium text-ink',
                                  children: [
                                    booking.tickets,
                                    ' ',
                                    booking.tickets === 1 ? 'ticket' : 'tickets',
                                    ' \u00D7',
                                    ' ',
                                    formatPrice(booking.unitPrice),
                                  ],
                                }),
                                _jsx('p', {
                                  className: 'text-lg font-bold text-ink',
                                  children: formatPrice(booking.totalPrice),
                                }),
                              ],
                            }),
                            booking.canCancel &&
                              _jsx('button', {
                                type: 'button',
                                onClick: () => setConfirmTarget(booking),
                                className:
                                  'rounded-sm border border-danger/40 px-4 py-2 text-sm font-semibold text-danger transition hover:bg-danger-tint',
                                children: 'Cancel booking',
                              }),
                          ],
                        }),
                      ],
                    },
                    booking.id,
                  );
                }),
              }),
      _jsx(CancelConfirmDialog, {
        booking: confirmTarget,
        isPending: cancelMutation.isPending,
        onCancel: () => setConfirmTarget(null),
        onConfirm: handleConfirmCancel,
      }),
    ],
  });
}
