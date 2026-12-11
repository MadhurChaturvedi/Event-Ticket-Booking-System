import { ConflictError, NotFoundError } from '../errors/AppError';
import { EventDto, toEventDto } from '../mappers/eventMapper';
import { toMinorUnits } from '../mappers/moneyMapper';
import { IEventRepository, UpdateEventData } from '../repositories/interfaces/IEventRepository';
import { CreateEventInput, ListEventsQuery, UpdateEventInput } from '../schemas/eventSchemas';

export interface IConfirmedBookingChecker {
  hasConfirmedBookingsForEvent(eventId: string): Promise<boolean>;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedEventsDto {
  events: EventDto[];
  pagination: PaginationMeta;
}

/**
 * Business logic for event management, enforcing unique codes, seat invariants, and deletion rules.
 */
export class EventService {
  constructor(
    private readonly eventRepo: IEventRepository,
    private readonly bookingChecker: IConfirmedBookingChecker,
    private readonly onEventMutation?: () => Promise<void>,
  ) {}

  private async invalidateCache(): Promise<void> {
    if (this.onEventMutation) {
      await this.onEventMutation();
    }
  }

  /**
   * Creates a new event with integer minor price and initial seatsAvailable equal to totalSeats.
   */
  async createEvent(input: CreateEventInput, adminUserId: string): Promise<EventDto> {
    const created = await this.eventRepo.create({
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      dateTime: input.dateTime,
      ticketPriceMinor: toMinorUnits(input.ticketPrice),
      totalSeats: input.totalSeats,
      seatsAvailable: input.totalSeats,
      createdBy: adminUserId,
    });
    await this.invalidateCache();
    return toEventDto(created);
  }

  /**
   * Lists upcoming events sorted ascending by dateTime with pagination metadata.
   */
  async listUpcomingEvents(query: ListEventsQuery): Promise<PaginatedEventsDto> {
    const result = await this.eventRepo.findUpcoming(query.page, query.limit, new Date());
    const totalPages = Math.max(1, Math.ceil(result.total / query.limit));
    return {
      events: result.items.map(toEventDto),
      pagination: {
        page: query.page,
        limit: query.limit,
        total: result.total,
        totalPages,
      },
    };
  }

  /**
   * Updates editable event metadata. Seat counts can never be altered via PUT.
   */
  async updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
    const updatePayload: UpdateEventData = {
      ...(input.eventCode !== undefined ? { eventCode: input.eventCode } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.venue !== undefined ? { venue: input.venue } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.dateTime !== undefined ? { dateTime: input.dateTime } : {}),
      ...(input.ticketPrice !== undefined
        ? { ticketPriceMinor: toMinorUnits(input.ticketPrice) }
        : {}),
    };

    const updated = await this.eventRepo.updateById(id, updatePayload);
    if (!updated) {
      throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
    }

    await this.invalidateCache();
    return toEventDto(updated);
  }

  /**
   * Deletes an event unless it has confirmed bookings (rejected with 409 EVENT_HAS_BOOKINGS).
   */
  async deleteEvent(id: string): Promise<void> {
    const hasConfirmed = await this.bookingChecker.hasConfirmedBookingsForEvent(id);
    if (hasConfirmed) {
      throw new ConflictError(
        'EVENT_HAS_BOOKINGS',
        'Cannot delete an event that has confirmed bookings',
      );
    }

    const deleted = await this.eventRepo.deleteById(id);
    if (!deleted) {
      throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
    }

    await this.invalidateCache();
  }
}
