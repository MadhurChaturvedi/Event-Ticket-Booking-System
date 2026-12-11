import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookingModal } from '../components/events/BookingModal';
import { EventCard } from '../components/events/EventCard';
import { EventFilters, FilterState } from '../components/events/EventFilters';
import { EventSkeletonGrid } from '../components/events/EventSkeleton';
import { useDebounce } from '../hooks/useDebounce';
import { useEventsQuery } from '../hooks/useEvents';
import { EventCategory, EventItem } from '../types/api';

const VALID_CATEGORIES = new Set<string>(['concert', 'conference', 'sports', 'theatre']);

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const rawCategory = searchParams.get('category') ?? '';
  const filters: FilterState = {
    name: searchParams.get('name') ?? '',
    venue: searchParams.get('venue') ?? '',
    category: VALID_CATEGORIES.has(rawCategory) ? (rawCategory as EventCategory) : '',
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

  const updateFilters = useCallback(
    (patch: Partial<FilterState>) => {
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
    (nextPage: number) => {
      const next = new URLSearchParams(searchParams);
      next.set('page', String(nextPage));
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const resetFilters = useCallback(() => {
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Upcoming live experiences
        </h1>
        <p className="text-sm text-ink-muted sm:text-base">
          Discover concerts, conferences, sports, and theatre with instant seat confirmation.
        </p>
      </div>

      <EventFilters filters={filters} onChange={updateFilters} onReset={resetFilters} />

      {isLoading ? (
        <EventSkeletonGrid />
      ) : isError ? (
        <div className="rounded-md border border-danger/30 bg-danger-tint p-6 text-center text-sm text-danger">
          Could not load events right now. Please try again in a moment.
        </div>
      ) : !data || data.events.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-md border border-hairline-soft bg-surface-soft px-6 py-16 text-center">
          <Sparkles className="h-8 w-8 text-ink-muted" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-ink">No matching upcoming events</h2>
          <p className="mt-1 max-w-md text-sm text-ink-muted">
            Try clearing a filter or broadening your date and price range.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 rounded-full border border-ink px-5 py-2 text-sm font-semibold text-ink hover:bg-surface-canvas"
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.events.map((ev) => (
              <EventCard key={ev.id} event={ev} onBookClick={setSelectedEvent} />
            ))}
          </div>

          {data.pagination.totalPages > 1 && (
            <nav
              aria-label="Events pagination"
              className="flex items-center justify-between border-t border-hairline-soft pt-6"
            >
              <button
                type="button"
                disabled={data.pagination.page <= 1}
                onClick={() => setPage(data.pagination.page - 1)}
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline px-4 py-2 text-sm font-medium text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>

              <span className="text-sm text-ink-muted">
                Page <strong className="text-ink">{data.pagination.page}</strong> of{' '}
                <strong className="text-ink">{data.pagination.totalPages}</strong> (
                {data.pagination.total} total)
              </span>

              <button
                type="button"
                disabled={data.pagination.page >= data.pagination.totalPages}
                onClick={() => setPage(data.pagination.page + 1)}
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline px-4 py-2 text-sm font-medium text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}

      <BookingModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
    </div>
  );
}
