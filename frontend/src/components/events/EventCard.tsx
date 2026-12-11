import { Calendar, MapPin, Users } from 'lucide-react';
import { EventItem } from '../../types/api';
import { formatEventDate, formatPrice, isEventStarted } from '../../utils/formatters';
import { CATEGORY_META } from './categoryStyles';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const meta = CATEGORY_META[event.category];
  const Icon = meta.icon;
  const started = isEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const disabled = started || soldOut;

  let buttonLabel = 'Book tickets';
  if (started) buttonLabel = 'Event started';
  else if (soldOut) buttonLabel = 'Sold out';

  return (
    <article className="group flex flex-col overflow-hidden rounded-md border border-hairline-soft bg-surface-canvas shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-card-hover">
      <div className={`relative flex h-32 items-end justify-between p-4 ${meta.bannerClass}`}>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${meta.chipClass}`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {meta.label}
        </span>

        <span className="rounded-full bg-surface-canvas/90 px-2.5 py-1 font-mono text-[11px] font-semibold text-ink shadow-sm">
          {event.eventCode}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h2 className="line-clamp-2 text-lg font-semibold leading-snug text-ink">{event.name}</h2>

        <div className="mt-3 space-y-1.5 text-sm text-ink-muted">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
            <span className="truncate">{event.venue}</span>
          </p>
          <p className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
            <span>{formatEventDate(event.dateTime)}</span>
          </p>
          <p className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
            <span>
              {soldOut ? (
                <span className="font-semibold text-danger">0 seats left</span>
              ) : (
                <>
                  <span className="font-semibold text-ink">{event.seatsAvailable}</span> of{' '}
                  {event.totalSeats} seats left
                </>
              )}
            </span>
          </p>
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-hairline-soft pt-4 mt-5">
          <div>
            <span className="block text-xs text-ink-muted">Per ticket</span>
            <span className="text-lg font-bold text-ink">{formatPrice(event.ticketPrice)}</span>
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={() => onBookClick(event)}
            className="rounded-sm bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-active disabled:cursor-not-allowed disabled:bg-brand-disabled"
          >
            {buttonLabel}
          </button>
        </div>
      </div>
    </article>
  );
}
