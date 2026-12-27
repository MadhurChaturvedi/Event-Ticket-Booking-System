import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from 'react/jsx-runtime';
import { Calendar, CheckCircle2, MapPin, Users } from 'lucide-react';
import { MAX_TICKETS_PER_EVENT } from '../../types/api';
import { formatEventDate, formatPrice, isEventStarted } from '../../utils/formatters';
import { CATEGORY_META } from './categoryStyles';
export function EventCard({ event, bookedCount = 0, onBookClick }) {
  const meta = CATEGORY_META[event.category];
  const Icon = meta.icon;
  const started = isEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const limitReached = bookedCount >= MAX_TICKETS_PER_EVENT;
  const disabled = started || soldOut || limitReached;
  let buttonLabel = bookedCount > 0 ? 'Book more' : 'Book tickets';
  if (started) buttonLabel = 'Event started';
  else if (soldOut) buttonLabel = 'Sold out';
  else if (limitReached)
    buttonLabel = `Limit reached (${MAX_TICKETS_PER_EVENT}/${MAX_TICKETS_PER_EVENT})`;
  return _jsxs('article', {
    className:
      'flex flex-col rounded-md border border-hairline bg-surface-canvas p-5 shadow-card transition hover:border-hairline-strong hover:shadow-card-hover',
    children: [
      _jsxs('div', {
        className: 'flex items-center justify-between gap-2 border-b border-hairline-soft pb-3',
        children: [
          _jsxs('span', {
            className: `inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium ${meta.chipClass}`,
            children: [_jsx(Icon, { className: 'h-3.5 w-3.5', 'aria-hidden': 'true' }), meta.label],
          }),
          _jsxs('div', {
            className: 'flex items-center gap-2',
            children: [
              bookedCount > 0 &&
                _jsxs('span', {
                  className:
                    'inline-flex items-center gap-1 rounded-sm bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700',
                  children: [
                    _jsx(CheckCircle2, { className: 'h-3 w-3', 'aria-hidden': 'true' }),
                    'Booked (',
                    bookedCount,
                    ')',
                  ],
                }),
              _jsx('span', {
                className:
                  'rounded-sm bg-surface-strong px-2 py-0.5 font-mono text-xs font-medium text-ink-body',
                children: event.eventCode,
              }),
            ],
          }),
        ],
      }),
      _jsx('h2', {
        className: 'mt-3.5 line-clamp-2 text-base font-semibold leading-snug text-ink',
        children: event.name,
      }),
      _jsxs('div', {
        className: 'mt-3 space-y-2 text-sm text-ink-muted',
        children: [
          _jsxs('p', {
            className: 'flex items-center gap-2',
            children: [
              _jsx(MapPin, { className: 'h-4 w-4 shrink-0 text-ink-soft', 'aria-hidden': 'true' }),
              _jsx('span', { className: 'truncate', children: event.venue }),
            ],
          }),
          _jsxs('p', {
            className: 'flex items-center gap-2',
            children: [
              _jsx(Calendar, {
                className: 'h-4 w-4 shrink-0 text-ink-soft',
                'aria-hidden': 'true',
              }),
              _jsx('span', { children: formatEventDate(event.dateTime) }),
            ],
          }),
          _jsxs('p', {
            className: 'flex items-center gap-2',
            children: [
              _jsx(Users, { className: 'h-4 w-4 shrink-0 text-ink-soft', 'aria-hidden': 'true' }),
              _jsx('span', {
                children: soldOut
                  ? _jsx('span', {
                      className: 'font-medium text-danger',
                      children: '0 seats available',
                    })
                  : _jsxs(_Fragment, {
                      children: [
                        _jsx('span', {
                          className: 'font-semibold text-ink',
                          children: event.seatsAvailable,
                        }),
                        ' /',
                        ' ',
                        event.totalSeats,
                        ' seats available',
                      ],
                    }),
              }),
            ],
          }),
        ],
      }),
      _jsxs('div', {
        className:
          'mt-auto flex items-center justify-between border-t border-hairline-soft pt-4 mt-5',
        children: [
          _jsxs('div', {
            children: [
              _jsx('span', { className: 'block text-xs text-ink-muted', children: 'Ticket price' }),
              _jsx('span', {
                className: 'text-lg font-semibold text-ink',
                children: formatPrice(event.ticketPrice),
              }),
            ],
          }),
          _jsx('button', {
            type: 'button',
            disabled: disabled,
            onClick: () => onBookClick(event),
            className:
              'rounded-sm bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-active disabled:cursor-not-allowed disabled:bg-brand-disabled disabled:text-ink-muted',
            children: buttonLabel,
          }),
        ],
      }),
    ],
  });
}
