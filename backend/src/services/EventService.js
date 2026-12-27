'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.EventService = void 0;
const AppError_1 = require('../errors/AppError');
const eventMapper_1 = require('../mappers/eventMapper');
const moneyMapper_1 = require('../mappers/moneyMapper');
/**
 * Business logic for event management, search, and versioned cache invalidation.
 */
class EventService {
  eventRepo;
  bookingChecker;
  cache;
  constructor(eventRepo, bookingChecker, cache) {
    this.eventRepo = eventRepo;
    this.bookingChecker = bookingChecker;
    this.cache = cache;
  }
  async invalidateCache() {
    if (this.cache) {
      await this.cache.bumpEventsVersion();
    }
  }
  async withEventListCache(cacheQuery, page, limit, loader) {
    if (this.cache) {
      const key = await this.cache.buildEventListKey(cacheQuery);
      const cached = await this.cache.getJson(key);
      if (cached) {
        return cached;
      }
      const fresh = await this.buildPaginatedResponse(page, limit, loader);
      await this.cache.setJson(key, fresh, 60);
      return fresh;
    }
    return this.buildPaginatedResponse(page, limit, loader);
  }
  async buildPaginatedResponse(page, limit, loader) {
    const result = await loader();
    const totalPages = Math.max(1, Math.ceil(result.total / limit));
    return {
      events: result.items.map(eventMapper_1.toEventDto),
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
  async createEvent(input, adminUserId) {
    const created = await this.eventRepo.create({
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      dateTime: input.dateTime,
      ticketPriceMinor: (0, moneyMapper_1.toMinorUnits)(input.ticketPrice),
      totalSeats: input.totalSeats,
      seatsAvailable: input.totalSeats,
      createdBy: adminUserId,
    });
    await this.invalidateCache();
    return (0, eventMapper_1.toEventDto)(created);
  }
  /**
   * Lists upcoming events sorted ascending by dateTime with pagination and Redis caching.
   */
  async listUpcomingEvents(query) {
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
  async searchEvents(query) {
    const priceMinMinor =
      query.priceMin !== undefined ? (0, moneyMapper_1.toMinorUnits)(query.priceMin) : undefined;
    const priceMaxMinor =
      query.priceMax !== undefined ? (0, moneyMapper_1.toMinorUnits)(query.priceMax) : undefined;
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
  async updateEvent(id, input) {
    const updatePayload = {
      ...(input.eventCode !== undefined ? { eventCode: input.eventCode } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.venue !== undefined ? { venue: input.venue } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.dateTime !== undefined ? { dateTime: input.dateTime } : {}),
      ...(input.ticketPrice !== undefined
        ? { ticketPriceMinor: (0, moneyMapper_1.toMinorUnits)(input.ticketPrice) }
        : {}),
    };
    const updated = await this.eventRepo.updateById(id, updatePayload);
    if (!updated) {
      throw new AppError_1.NotFoundError('EVENT_NOT_FOUND', 'Event not found');
    }
    await this.invalidateCache();
    return (0, eventMapper_1.toEventDto)(updated);
  }
  /**
   * Deletes an event unless it has confirmed bookings (rejected with 409 EVENT_HAS_BOOKINGS).
   */
  async deleteEvent(id) {
    const hasConfirmed = await this.bookingChecker.hasConfirmedBookingsForEvent(id);
    if (hasConfirmed) {
      throw new AppError_1.ConflictError(
        'EVENT_HAS_BOOKINGS',
        'Cannot delete an event that has confirmed bookings',
      );
    }
    const deleted = await this.eventRepo.deleteById(id);
    if (!deleted) {
      throw new AppError_1.NotFoundError('EVENT_NOT_FOUND', 'Event not found');
    }
    await this.invalidateCache();
  }
}
exports.EventService = EventService;
