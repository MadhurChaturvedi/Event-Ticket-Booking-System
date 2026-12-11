import { ConflictError, NotFoundError } from '../errors/AppError';
import { CacheService } from '../infra/cacheService';
import { IdempotencyService } from '../infra/idempotencyService';
import { BookingDto, toBookingDto } from '../mappers/bookingMapper';
import { EventDto, toEventDto } from '../mappers/eventMapper';
import { IBookingRepository } from '../repositories/interfaces/IBookingRepository';

/**
 * Business logic for concurrency-safe ticket booking, seat additions, and cancellations.
 */
export class BookingService {
  constructor(
    private readonly bookingRepo: IBookingRepository,
    private readonly cache?: CacheService,
    private readonly idempotency?: IdempotencyService,
  ) {}

  private async invalidateEventsCache(): Promise<void> {
    if (this.cache) {
      await this.cache.bumpEventsVersion();
    }
  }

  /**
   * Books tickets inside a MongoDB transaction with optional Redis idempotency protection.
   */
  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number,
    idempotencyKey?: string,
  ): Promise<BookingDto> {
    const cleanKey = idempotencyKey?.trim() || undefined;

    if (cleanKey && this.idempotency) {
      const state = await this.idempotency.begin(userId, eventId, cleanKey);
      if (state.state === 'completed') {
        const stored = state.body as { booking: BookingDto };
        return stored.booking;
      }
      if (state.state === 'in_progress') {
        throw new ConflictError(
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
      const dto = toBookingDto(created, now);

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
  async addSeats(eventId: string, seats: number): Promise<EventDto> {
    const updated = await this.bookingRepo.addSeatsToEvent(eventId, seats);
    if (!updated) {
      throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
    }
    await this.invalidateEventsCache();
    return toEventDto(updated);
  }

  /**
   * Lists the authenticated user's bookings sorted newest first with computed canCancel flags.
   */
  async getMyBookings(userId: string): Promise<BookingDto[]> {
    const now = new Date();
    const bookings = await this.bookingRepo.findUserBookings(userId);
    return bookings.map((item) => toBookingDto(item, now));
  }

  /**
   * Cancels a confirmed booking owned by the user before the event starts and restores seats.
   */
  async cancelBooking(userId: string, bookingId: string): Promise<BookingDto> {
    const now = new Date();
    const cancelled = await this.bookingRepo.cancelBookingTransactional({
      bookingId,
      userId,
      now,
    });
    await this.invalidateEventsCache();
    return toBookingDto(cancelled, now);
  }
}
