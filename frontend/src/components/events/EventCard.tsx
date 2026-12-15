import { Calendar, CheckCircle2, MapPin, Users } from 'lucide-react';
import { EventItem, MAX_TICKETS_PER_EVENT } from '../../types/api';
import { formatEventDate, formatPrice, isEventStarted } from '../../utils/formatters';
import { CATEGORY_META } from './categoryStyles';

interface EventCardProps {
  event: EventItem;
  bookedCount?: number;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, bookedCount = 0, onBookClick }: EventCardProps) {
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

  return (
    <article className="flex flex-col rounded-md border border-hairline bg-surface-canvas p-5 shadow-card transition hover:border-hairline-strong hover:shadow-card-hover">
      <div className="flex items-center justify-between gap-2 border-b border-hairline-soft pb-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium ${meta.chipClass}`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {meta.label}
        </span>

        <div className="flex items-center gap-2">
          {bookedCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Booked ({bookedCount})
            </span>
          )}
          <span className="rounded-sm bg-surface-strong px-2 py-0.5 font-mono text-xs font-medium text-ink-body">
            {event.eventCode}
          </span>
        </div>
      </div>

      <h2 className="mt-3.5 line-clamp-2 text-base font-semibold leading-snug text-ink">
        {event.name}
      </h2>

      <div className="mt-3 space-y-2 text-sm text-ink-muted">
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
              <span className="font-medium text-danger">0 seats available</span>
            ) : (
              <>
                <span className="font-semibold text-ink">{event.seatsAvailable}</span> /{' '}
                {event.totalSeats} seats available
              </>
            )}
          </span>
        </p>
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-hairline-soft pt-4 mt-5">
        <div>
          <span className="block text-xs text-ink-muted">Ticket price</span>
          <span className="text-lg font-semibold text-ink">{formatPrice(event.ticketPrice)}</span>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onBookClick(event)}
          className="rounded-sm bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-active disabled:cursor-not-allowed disabled:bg-brand-disabled disabled:text-ink-muted"
        >
          {buttonLabel}
        </button>
      </div>
    </article>
  );
}
