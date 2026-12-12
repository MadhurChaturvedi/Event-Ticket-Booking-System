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
    <section aria-label="Search and filter events" className="space-y-4">
      <div className="flex flex-col gap-3 rounded-md border border-hairline bg-surface-canvas p-3 shadow-card sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="search-name" className="mb-1 block text-xs font-medium text-ink-muted">
            Event
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
              aria-hidden="true"
            />
            <input
              id="search-name"
              type="text"
              value={filters.name}
              onChange={(e) => onChange({ name: e.target.value })}
              placeholder="Search by event name..."
              className="w-full rounded-sm border border-hairline bg-surface-canvas py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-soft focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1">
          <label htmlFor="search-venue" className="mb-1 block text-xs font-medium text-ink-muted">
            Venue
          </label>
          <input
            id="search-venue"
            type="text"
            value={filters.venue}
            onChange={(e) => onChange({ venue: e.target.value })}
            placeholder="Filter by city or venue..."
            className="w-full rounded-sm border border-hairline bg-surface-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-soft focus:border-accent focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            aria-expanded={showAdvanced}
            className={`inline-flex h-[38px] items-center gap-1.5 rounded-sm border px-3.5 text-sm font-medium transition ${
              showAdvanced
                ? 'border-brand bg-surface-strong text-ink'
                : 'border-hairline bg-surface-canvas text-ink-body hover:bg-surface-soft'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Filters
          </button>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-[38px] items-center gap-1 rounded-sm border border-hairline px-3 text-sm font-medium text-ink-muted hover:bg-surface-soft hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </div>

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
                className={`rounded-sm border px-3.5 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? 'border-brand bg-brand text-white'
                    : 'border-hairline bg-surface-canvas text-ink-muted hover:border-hairline-strong hover:text-ink'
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
              className={`inline-flex items-center gap-1.5 rounded-sm border px-3.5 py-1.5 text-sm font-medium transition ${
                isActive
                  ? 'border-brand bg-brand text-white'
                  : 'border-hairline bg-surface-canvas text-ink-muted hover:border-hairline-strong hover:text-ink'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {meta.label}
            </button>
          );
        })}
      </div>

      {showAdvanced && (
        <div className="grid grid-cols-1 gap-4 rounded-md border border-hairline bg-surface-canvas p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="filter-date-from"
              className="mb-1 block text-xs font-medium text-ink-muted"
            >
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
            <label
              htmlFor="filter-date-to"
              className="mb-1 block text-xs font-medium text-ink-muted"
            >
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
            <label
              htmlFor="filter-price-min"
              className="mb-1 block text-xs font-medium text-ink-muted"
            >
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
            <label
              htmlFor="filter-price-max"
              className="mb-1 block text-xs font-medium text-ink-muted"
            >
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
