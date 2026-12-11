import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import { EventCategory } from '../../types/api';
import { CATEGORY_META } from './categoryStyles';

export interface FilterState {
  name: string;
  venue: string;
  category: EventCategory | '';
  dateFrom: string;
  dateTo: string;
  priceMin: string;
  priceMax: string;
}

interface EventFiltersProps {
  filters: FilterState;
  onChange: (next: Partial<FilterState>) => void;
  onReset: () => void;
}

const CATEGORIES: Array<EventCategory | ''> = ['', 'concert', 'conference', 'sports', 'theatre'];

export function EventFilters({ filters, onChange, onReset }: EventFiltersProps) {
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(filters.dateFrom || filters.dateTo || filters.priceMin || filters.priceMax),
  );

  const hasAnyFilter = Boolean(
    filters.name ||
    filters.venue ||
    filters.category ||
    filters.dateFrom ||
    filters.dateTo ||
    filters.priceMin ||
    filters.priceMax,
  );

  return (
    <section aria-label="Search and filter events" className="space-y-5">
      {/* Airbnb-style elevated pill search bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-hairline bg-surface-canvas p-2 shadow-pill sm:flex-row sm:items-center sm:rounded-full sm:pl-6 sm:pr-2">
        <div className="flex flex-1 items-center gap-2.5 border-b border-hairline-soft pb-2 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4">
          <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
          <div className="w-full">
            <label
              htmlFor="search-name"
              className="block text-[11px] font-bold uppercase tracking-wide text-ink"
            >
              Event
            </label>
            <input
              id="search-name"
              type="text"
              value={filters.name}
              onChange={(e) => onChange({ name: e.target.value })}
              placeholder="Search artists, talks, teams..."
              className="w-full bg-transparent text-sm text-ink placeholder:text-ink-soft focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-1 items-center gap-2.5 px-1 sm:px-3">
          <div className="w-full">
            <label
              htmlFor="search-venue"
              className="block text-[11px] font-bold uppercase tracking-wide text-ink"
            >
              Venue
            </label>
            <input
              id="search-venue"
              type="text"
              value={filters.venue}
              onChange={(e) => onChange({ venue: e.target.value })}
              placeholder="City or arena"
              className="w-full bg-transparent text-sm text-ink placeholder:text-ink-soft focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            aria-expanded={showAdvanced}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition ${
              showAdvanced
                ? 'border-ink bg-surface-strong text-ink'
                : 'border-hairline bg-surface-canvas text-ink hover:border-ink'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Filters
          </button>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-10 items-center gap-1 rounded-full px-3 text-xs font-semibold text-ink-muted hover:bg-surface-soft hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Category icon strip */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Category filter">
        {CATEGORIES.map((cat) => {
          const isActive = filters.category === cat;
          if (cat === '') {
            return (
              <button
                key="all"
                type="button"
                aria-pressed={isActive}
                onClick={() => onChange({ category: '' })}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'border-ink bg-ink text-white'
                    : 'border-hairline bg-surface-canvas text-ink-muted hover:border-ink hover:text-ink'
                }`}
              >
                All events
              </button>
            );
          }

          const meta = CATEGORY_META[cat];
          const Icon = meta.icon;
          return (
            <button
              key={cat}
              type="button"
              aria-pressed={isActive}
              onClick={() => onChange({ category: isActive ? '' : cat })}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${
                isActive
                  ? 'border-ink bg-ink text-white'
                  : 'border-hairline bg-surface-canvas text-ink-muted hover:border-ink hover:text-ink'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {meta.label}
            </button>
          );
        })}
      </div>

      {/* Expandable Date & Price Range Filters */}
      {showAdvanced && (
        <div className="grid grid-cols-1 gap-4 rounded-md border border-hairline-soft bg-surface-soft p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-date-from" className="mb-1 block text-xs font-semibold text-ink">
              From date
            </label>
            <input
              id="filter-date-from"
              type="date"
              value={filters.dateFrom}
              onChange={(e) => onChange({ dateFrom: e.target.value })}
              className="w-full rounded-sm border border-hairline bg-surface-canvas px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="filter-date-to" className="mb-1 block text-xs font-semibold text-ink">
              To date
            </label>
            <input
              id="filter-date-to"
              type="date"
              value={filters.dateTo}
              onChange={(e) => onChange({ dateTo: e.target.value })}
              className="w-full rounded-sm border border-hairline bg-surface-canvas px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="filter-price-min" className="mb-1 block text-xs font-semibold text-ink">
              Min price (INR)
            </label>
            <input
              id="filter-price-min"
              type="number"
              min="0"
              step="1"
              value={filters.priceMin}
              onChange={(e) => onChange({ priceMin: e.target.value })}
              placeholder="0"
              className="w-full rounded-sm border border-hairline bg-surface-canvas px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="filter-price-max" className="mb-1 block text-xs font-semibold text-ink">
              Max price (INR)
            </label>
            <input
              id="filter-price-max"
              type="number"
              min="0"
              step="1"
              value={filters.priceMax}
              onChange={(e) => onChange({ priceMax: e.target.value })}
              placeholder="5000"
              className="w-full rounded-sm border border-hairline bg-surface-canvas px-3 py-2 text-sm text-ink"
            />
          </div>
        </div>
      )}
    </section>
  );
}
