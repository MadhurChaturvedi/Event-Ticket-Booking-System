'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.BookingService = void 0;
const AppError_1 = require('../errors/AppError');
const bookingMapper_1 = require('../mappers/bookingMapper');
const eventMapper_1 = require('../mappers/eventMapper');
/**
 * Business logic for concurrency-safe ticket booking, seat additions, and cancellations.
 */
class BookingService {
  bookingRepo;
  cache;
  idempotency;
  constructor(bookingRepo, cache, idempotency) {
    this.bookingRepo = bookingRepo;
    this.cache = cache;
    this.idempotency = idempotency;
  }
  async invalidateEventsCache() {
    if (this.cache) {
      await this.cache.bumpEventsVersion();
    }
  }
  /**
   * Books tickets inside a MongoDB transaction with optional Redis idempotency protection.
   */
  async bookTickets(userId, eventId, tickets, idempotencyKey) {
    const cleanKey = idempotencyKey?.trim() || undefined;
    if (cleanKey && this.idempotency) {
      const state = await this.idempotency.begin(userId, eventId, cleanKey);
      if (state.state === 'completed') {
        const stored = state.body;
        return stored.booking;
      }
      if (state.state === 'in_progress') {
        throw new AppError_1.ConflictError(
          'IDEMPOTENCY_IN_PROGRESS',
          'A booking request with this Idempotency-Key is already being processed',
        );
      }
    }
    try {
      const now = new Date();
      const created = await this.bookingRepo.bookTicketsTransactional({
        userId,
        eventId,
        tickets,
        now,
        idempotencyKey: cleanKey,
      });
      await this.invalidateEventsCache();
      const dto = (0, bookingMapper_1.toBookingDto)(created, now);
      if (cleanKey && this.idempotency) {
        await this.idempotency.complete(userId, eventId, cleanKey, 201, { booking: dto });
      }
      return dto;
    } catch (err) {
      if (cleanKey && this.idempotency) {
        await this.idempotency.abort(userId, eventId, cleanKey);
      }
      throw err;
    }
  }
  /**
   * Increments both totalSeats and seatsAvailable for an event (admin only).
   */
  async addSeats(eventId, seats) {
    const updated = await this.bookingRepo.addSeatsToEvent(eventId, seats);
    if (!updated) {
      throw new AppError_1.NotFoundError('EVENT_NOT_FOUND', 'Event not found');
    }
    await this.invalidateEventsCache();
    return (0, eventMapper_1.toEventDto)(updated);
  }
  /**
   * Lists the authenticated user's bookings sorted newest first with computed canCancel flags.
   */
  async getMyBookings(userId) {
    const now = new Date();
    const bookings = await this.bookingRepo.findUserBookings(userId);
    return bookings.map((item) => (0, bookingMapper_1.toBookingDto)(item, now));
  }
  /**
   * Cancels a confirmed booking owned by the user before the event starts and restores seats.
   */
  async cancelBooking(userId, bookingId) {
    const now = new Date();
    const cancelled = await this.bookingRepo.cancelBookingTransactional({
      bookingId,
      userId,
      now,
    });
    await this.invalidateEventsCache();
    return (0, bookingMapper_1.toBookingDto)(cancelled, now);
  }
}
exports.BookingService = BookingService;
