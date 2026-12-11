import { ConflictError, NotFoundError } from '../errors/AppError';
import { CacheService } from '../infra/cacheService';
import { EventDto, toEventDto } from '../mappers/eventMapper';
import { toMinorUnits } from '../mappers/moneyMapper';
import {
  IEventRepository,
  PaginatedEventsResult,
  UpdateEventData,
} from '../repositories/interfaces/IEventRepository';
import {
  CreateEventInput,
  ListEventsQuery,
  SearchEventsQuery,
  UpdateEventInput,
} from '../schemas/eventSchemas';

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
 * Business logic for event management, search, and versioned cache invalidation.
 */
export class EventService {
  constructor(
    private readonly eventRepo: IEventRepository,
    private readonly bookingChecker: IConfirmedBookingChecker,
    private readonly cache?: CacheService,
  ) {}

  private async invalidateCache(): Promise<void> {
    if (this.cache) {
      await this.cache.bumpEventsVersion();
    }
  }

  private async withEventListCache(
    cacheQuery: Record<string, unknown>,
    page: number,
    limit: number,
    loader: () => Promise<PaginatedEventsResult>,
  ): Promise<PaginatedEventsDto> {
    if (this.cache) {
      const key = await this.cache.buildEventListKey(cacheQuery);
      const cached = await this.cache.getJson<PaginatedEventsDto>(key);
      if (cached) {
        return cached;
      }

      const fresh = await this.buildPaginatedResponse(page, limit, loader);
      await this.cache.setJson(key, fresh, 60);
      return fresh;
    }

    return this.buildPaginatedResponse(page, limit, loader);
  }

  private async buildPaginatedResponse(
    page: number,
    limit: number,
    loader: () => Promise<PaginatedEventsResult>,
  ): Promise<PaginatedEventsDto> {
    const result = await loader();
    const totalPages = Math.max(1, Math.ceil(result.total / limit));
    return {
      events: result.items.map(toEventDto),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages,
      },
    };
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
   * Lists upcoming events sorted ascending by dateTime with pagination and Redis caching.
   */
  async listUpcomingEvents(query: ListEventsQuery): Promise<PaginatedEventsDto> {
    return this.withEventListCache(
      { scope: 'list', page: query.page, limit: query.limit },
      query.page,
      query.limit,
      () => this.eventRepo.findUpcoming(query.page, query.limit, new Date()),
    );
  }

  /**
   * Searches upcoming events across combinable filters with versioned Redis caching.
   */
  async searchEvents(query: SearchEventsQuery): Promise<PaginatedEventsDto> {
    const priceMinMinor = query.priceMin !== undefined ? toMinorUnits(query.priceMin) : undefined;
    const priceMaxMinor = query.priceMax !== undefined ? toMinorUnits(query.priceMax) : undefined;

    return this.withEventListCache(
      {
        scope: 'search',
        name: query.name,
        venue: query.venue,
        category: query.category,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        priceMinMinor,
        priceMaxMinor,
        page: query.page,
        limit: query.limit,
      },
      query.page,
      query.limit,
      () =>
        this.eventRepo.searchUpcoming(
          {
            name: query.name,
            venue: query.venue,
            category: query.category,
            dateFrom: query.dateFrom,
            dateTo: query.dateTo,
            priceMinMinor,
            priceMaxMinor,
          },
          query.page,
          query.limit,
          new Date(),
        ),
    );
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
