import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from 'react/jsx-runtime';
import { CalendarX, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookingModal } from '../components/events/BookingModal';
import { EventCard } from '../components/events/EventCard';
import { EventFilters } from '../components/events/EventFilters';
import { EventSkeletonGrid } from '../components/events/EventSkeleton';
import { useMyBookingsQuery } from '../hooks/useBookings';
import { useDebounce } from '../hooks/useDebounce';
import { useEventsQuery } from '../hooks/useEvents';
const VALID_CATEGORIES = new Set(['concert', 'conference', 'sports', 'theatre']);
export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedEventId, setSelectedEventId] = useState(null);
  const rawCategory = searchParams.get('category') ?? '';
  const filters = {
    name: searchParams.get('name') ?? '',
    venue: searchParams.get('venue') ?? '',
    category: VALID_CATEGORIES.has(rawCategory) ? rawCategory : '',
    dateFrom: searchParams.get('dateFrom') ?? '',
    dateTo: searchParams.get('dateTo') ?? '',
    priceMin: searchParams.get('priceMin') ?? '',
    priceMax: searchParams.get('priceMax') ?? '',
  };
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);
  const debouncedName = useDebounce(filters.name, 300);
  const debouncedVenue = useDebounce(filters.venue, 300);
  const queryParams = useMemo(
    () => ({
      name: debouncedName || undefined,
      venue: debouncedVenue || undefined,
      category: filters.category || undefined,
      dateFrom: filters.dateFrom || undefined,
      dateTo: filters.dateTo || undefined,
      priceMin: filters.priceMin || undefined,
      priceMax: filters.priceMax || undefined,
      page,
      limit: 9,
    }),
    [
      debouncedName,
      debouncedVenue,
      filters.category,
      filters.dateFrom,
      filters.dateTo,
      filters.priceMin,
      filters.priceMax,
      page,
    ],
  );
  const { data, isLoading, isError } = useEventsQuery(queryParams);
  const { data: myBookings } = useMyBookingsQuery();
  const bookedCountByEvent = useMemo(() => {
    const map = new Map();
    if (!myBookings) return map;
    for (const booking of myBookings) {
      if (booking.status === 'confirmed') {
        map.set(booking.eventId, (map.get(booking.eventId) ?? 0) + booking.tickets);
      }
    }
    return map;
  }, [myBookings]);
  const selectedEvent = useMemo(
    () => data?.events.find((ev) => ev.id === selectedEventId) ?? null,
    [data, selectedEventId],
  );
  const updateFilters = useCallback(
    (patch) => {
      const next = new URLSearchParams(searchParams);
      for (const [k, v] of Object.entries(patch)) {
        if (v && v.trim() !== '') next.set(k, v);
        else next.delete(k);
      }
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );
  const setPage = useCallback(
    (nextPage) => {
      const next = new URLSearchParams(searchParams);
      next.set('page', String(nextPage));
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );
  const resetFilters = useCallback(() => {
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);
  return _jsxs('div', {
    className: 'space-y-6',
    children: [
      _jsxs('div', {
        className: 'border-b border-hairline pb-4',
        children: [
          _jsx('h1', {
            className: 'text-2xl font-semibold tracking-tight text-ink',
            children: 'Upcoming events',
          }),
          _jsx('p', {
            className: 'mt-1 text-sm text-ink-muted',
            children:
              'Browse scheduled events, check real-time seat inventory, and reserve tickets.',
          }),
        ],
      }),
      _jsx(EventFilters, { filters: filters, onChange: updateFilters, onReset: resetFilters }),
      isLoading
        ? _jsx(EventSkeletonGrid, {})
        : isError
          ? _jsx('div', {
              className:
                'rounded-md border border-danger/30 bg-danger-tint p-6 text-center text-sm text-danger',
              children: 'Could not load events right now. Please try again in a moment.',
            })
          : !data || data.events.length === 0
            ? _jsxs('div', {
                className:
                  'flex flex-col items-center justify-center rounded-md border border-hairline bg-surface-canvas px-6 py-16 text-center',
                children: [
                  _jsx(CalendarX, { className: 'h-8 w-8 text-ink-soft', 'aria-hidden': 'true' }),
                  _jsx('h2', {
                    className: 'mt-3 text-base font-semibold text-ink',
                    children: 'No matching upcoming events',
                  }),
                  _jsx('p', {
                    className: 'mt-1 max-w-md text-sm text-ink-muted',
                    children:
                      'Adjust your search criteria or reset filters to view all scheduled events.',
                  }),
                  _jsx('button', {
                    type: 'button',
                    onClick: resetFilters,
                    className:
                      'mt-5 rounded-sm border border-hairline px-4 py-2 text-sm font-medium text-ink hover:bg-surface-soft',
                    children: 'Reset filters',
                  }),
                ],
              })
            : _jsxs(_Fragment, {
                children: [
                  _jsx('div', {
                    className: 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3',
                    children: data.events.map((ev) =>
                      _jsx(
                        EventCard,
                        {
                          event: ev,
                          bookedCount: bookedCountByEvent.get(ev.id) ?? 0,
                          onBookClick: (clicked) => setSelectedEventId(clicked.id),
                        },
                        ev.id,
                      ),
                    ),
                  }),
                  data.pagination.totalPages > 1 &&
                    _jsxs('nav', {
                      'aria-label': 'Events pagination',
                      className: 'flex items-center justify-between border-t border-hairline pt-5',
                      children: [
                        _jsxs('button', {
                          type: 'button',
                          disabled: data.pagination.page <= 1,
                          onClick: () => setPage(data.pagination.page - 1),
                          className:
                            'inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-surface-canvas px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-40',
                          children: [
                            _jsx(ChevronLeft, { className: 'h-4 w-4', 'aria-hidden': 'true' }),
                            'Previous',
                          ],
                        }),
                        _jsxs('span', {
                          className: 'text-sm text-ink-muted',
                          children: [
                            'Page ',
                            _jsx('strong', {
                              className: 'text-ink',
                              children: data.pagination.page,
                            }),
                            ' of',
                            ' ',
                            _jsx('strong', {
                              className: 'text-ink',
                              children: data.pagination.totalPages,
                            }),
                            ' (',
                            data.pagination.total,
                            ' total)',
                          ],
                        }),
                        _jsxs('button', {
                          type: 'button',
                          disabled: data.pagination.page >= data.pagination.totalPages,
                          onClick: () => setPage(data.pagination.page + 1),
                          className:
                            'inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-surface-canvas px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-40',
                          children: [
                            'Next',
                            _jsx(ChevronRight, { className: 'h-4 w-4', 'aria-hidden': 'true' }),
                          ],
                        }),
                      ],
                    }),
                ],
              }),
      _jsx(BookingModal, {
        event: selectedEvent,
        alreadyBookedCount: selectedEvent ? (bookedCountByEvent.get(selectedEvent.id) ?? 0) : 0,
        onClose: () => setSelectedEventId(null),
      }),
    ],
  });
}
