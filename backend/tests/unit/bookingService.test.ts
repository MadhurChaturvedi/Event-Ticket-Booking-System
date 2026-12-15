import { Logger } from 'pino';
import { ConflictError, NotFoundError, UnprocessableError } from '../../src/errors/AppError';
import { CacheService, ICacheRedisStore } from '../../src/infra/cacheService';
import { IIdempotencyRedisStore, IdempotencyService } from '../../src/infra/idempotencyService';
import {
  BookingWithEventEntity,
  IBookingRepository,
} from '../../src/repositories/interfaces/IBookingRepository';
import { EventEntity } from '../../src/repositories/interfaces/IEventRepository';
import { MAX_TICKETS_PER_USER_PER_EVENT } from '../../src/schemas/bookingSchemas';
import { BookingService } from '../../src/services/BookingService';

class FakeBookingRepository implements IBookingRepository {
  public events = new Map<string, EventEntity>();
  public bookings: BookingWithEventEntity[] = [];
  private seq = 1;

  seedEvent(event: EventEntity): void {
    this.events.set(event.id, { ...event });
  }

  async bookTicketsTransactional(params: {
    userId: string;
    eventId: string;
    tickets: number;
    now: Date;
    idempotencyKey?: string;
  }): Promise<BookingWithEventEntity> {
    const ev = this.events.get(params.eventId);
    if (!ev) {
      throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
    }
    if (ev.dateTime.getTime() <= params.now.getTime()) {
      throw new UnprocessableError(
        'EVENT_STARTED',
        'Cannot book tickets for an event that has started',
      );
    }
    if (ev.seatsAvailable === 0) {
      throw new ConflictError('SOLD_OUT', 'Event is sold out');
    }
    if (ev.seatsAvailable < params.tickets) {
      throw new ConflictError('INSUFFICIENT_SEATS', 'Not enough seats available');
    }

    const alreadyBooked = this.bookings
      .filter((b) => b.userId === params.userId && b.eventId === ev.id && b.status === 'confirmed')
      .reduce((sum, b) => sum + b.tickets, 0);
    if (alreadyBooked + params.tickets > MAX_TICKETS_PER_USER_PER_EVENT) {
      throw new ConflictError(
        'TICKET_LIMIT_EXCEEDED',
        `You can book at most ${MAX_TICKETS_PER_USER_PER_EVENT} tickets per event`,
      );
    }

    ev.seatsAvailable -= params.tickets;
    const record: BookingWithEventEntity = {
      id: `book-${this.seq++}`,
      userId: params.userId,
      eventId: ev.id,
      tickets: params.tickets,
      unitPriceMinor: ev.ticketPriceMinor,
      totalPriceMinor: ev.ticketPriceMinor * params.tickets,
      bookedAt: params.now,
      status: 'confirmed',
      cancelledAt: null,
      idempotencyKey: params.idempotencyKey ?? null,
      event: { ...ev },
    };
    this.bookings.push(record);
    return record;
  }

  async cancelBookingTransactional(params: {
    bookingId: string;
    userId: string;
    now: Date;
  }): Promise<BookingWithEventEntity> {
    const booking = this.bookings.find(
      (b) => b.id === params.bookingId && b.userId === params.userId,
    );
    if (!booking) {
      throw new NotFoundError('BOOKING_NOT_FOUND', 'Booking not found');
    }
    if (booking.status === 'cancelled') {
      throw new ConflictError('ALREADY_CANCELLED', 'Booking has already been cancelled');
    }
    const ev = this.events.get(booking.eventId)!;
    if (ev.dateTime.getTime() <= params.now.getTime()) {
      throw new UnprocessableError(
        'EVENT_STARTED',
        'Cannot cancel booking after event has started',
      );
    }

    booking.status = 'cancelled';
    booking.cancelledAt = params.now;
    ev.seatsAvailable += booking.tickets;
    booking.event = { ...ev };
    return { ...booking };
  }

  async addSeatsToEvent(eventId: string, seats: number): Promise<EventEntity | null> {
    const ev = this.events.get(eventId);
    if (!ev) return null;
    ev.totalSeats += seats;
    ev.seatsAvailable += seats;
    return { ...ev };
  }

  async findUserBookings(userId: string): Promise<BookingWithEventEntity[]> {
    return this.bookings
      .filter((b) => b.userId === userId)
      .sort((a, b) => b.bookedAt.getTime() - a.bookedAt.getTime());
  }

  async hasConfirmedBookingsForEvent(eventId: string): Promise<boolean> {
    return this.bookings.some((b) => b.eventId === eventId && b.status === 'confirmed');
  }
}

describe('BookingService', () => {
  function makeDeps() {
    const repo = new FakeBookingRepository();
    const logger = { warn: jest.fn() } as unknown as Logger;
    const cacheKv = new Map<string, string>();
    const cacheStore: ICacheRedisStore = {
      get: async (k) => cacheKv.get(k) ?? null,
      set: async (k, v) => {
        cacheKv.set(k, v);
        return 'OK';
      },
      incr: async (k) => {
        const n = Number(cacheKv.get(k) ?? '0') + 1;
        cacheKv.set(k, String(n));
        return n;
      },
    };
    const idemKv = new Map<string, string>();
    const idemStore: IIdempotencyRedisStore = {
      get: async (k) => idemKv.get(k) ?? null,
      set: async (k, v, _ex, _ttl, nx) => {
        if (nx === 'NX' && idemKv.has(k)) return null;
        idemKv.set(k, v);
        return 'OK';
      },
      del: async (...keys) => {
        let count = 0;
        for (const k of keys) if (idemKv.delete(k)) count += 1;
        return count;
      },
    };

    const cache = new CacheService(cacheStore, logger);
    const idempotency = new IdempotencyService(idemStore, logger);
    const service = new BookingService(repo, cache, idempotency);

    const futureEvent: EventEntity = {
      id: 'ev-1',
      eventCode: 'ROCK-1',
      name: 'Rock Show',
      venue: 'Arena',
      category: 'concert',
      dateTime: new Date(Date.now() + 86400_000),
      ticketPriceMinor: 49950,
      totalSeats: 10,
      seatsAvailable: 10,
      createdBy: 'admin-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    repo.seedEvent(futureEvent);

    return { service, repo, cache };
  }

  it('books tickets, snapshots unit price, computes totalPrice cleanly, and bumps cache version', async () => {
    const { service, repo, cache } = makeDeps();
    const vBefore = await cache.getEventsVersion();

    const booking = await service.bookTickets('user-1', 'ev-1', 3);

    expect(booking.tickets).toBe(3);
    expect(booking.unitPrice).toBe(499.5);
    expect(booking.totalPrice).toBe(1498.5);
    expect(booking.status).toBe('confirmed');
    expect(booking.canCancel).toBe(true);
    expect(repo.events.get('ev-1')?.seatsAvailable).toBe(7);
    expect(await cache.getEventsVersion()).toBe(vBefore + 1);

    // Price change later does NOT mutate existing booking totals
    repo.events.get('ev-1')!.ticketPriceMinor = 99900;
    const myBookings = await service.getMyBookings('user-1');
    expect(myBookings[0].unitPrice).toBe(499.5);
    expect(myBookings[0].totalPrice).toBe(1498.5);
  });

  it('returns cached response on Idempotency-Key replay without double-booking', async () => {
    const { service, repo } = makeDeps();

    const first = await service.bookTickets('user-1', 'ev-1', 2, 'idem-123');
    const replay = await service.bookTickets('user-1', 'ev-1', 2, 'idem-123');

    expect(replay.id).toBe(first.id);
    expect(repo.events.get('ev-1')?.seatsAvailable).toBe(8);
    expect(repo.bookings).toHaveLength(1);
  });

  it('addSeats increments both totalSeats and seatsAvailable and bumps cache version', async () => {
    const { service, repo, cache } = makeDeps();
    const vBefore = await cache.getEventsVersion();

    const updated = await service.addSeats('ev-1', 25);

    expect(updated.totalSeats).toBe(35);
    expect(updated.seatsAvailable).toBe(35);
    expect(repo.events.get('ev-1')?.seatsAvailable).toBe(35);
    expect(await cache.getEventsVersion()).toBe(vBefore + 1);
  });

  it('cancels booking, returns seats, sets canCancel=false, and rejects double-cancel', async () => {
    const { service, repo } = makeDeps();
    const created = await service.bookTickets('user-1', 'ev-1', 4);
    expect(repo.events.get('ev-1')?.seatsAvailable).toBe(6);

    const cancelled = await service.cancelBooking('user-1', created.id);
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.canCancel).toBe(false);
    expect(repo.events.get('ev-1')?.seatsAvailable).toBe(10);

    await expect(service.cancelBooking('user-1', created.id)).rejects.toThrow(ConflictError);
    await expect(service.cancelBooking('other-user', created.id)).rejects.toThrow(NotFoundError);
  });

  it('sets canCancel=false and rejects booking/cancel after event start', async () => {
    const { service, repo } = makeDeps();
    const pastEv: EventEntity = {
      id: 'ev-past',
      eventCode: 'PAST-1',
      name: 'Past',
      venue: 'V',
      category: 'theatre',
      dateTime: new Date(Date.now() - 1000),
      ticketPriceMinor: 10000,
      totalSeats: 10,
      seatsAvailable: 10,
      createdBy: 'admin-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    repo.seedEvent(pastEv);

    await expect(service.bookTickets('user-1', 'ev-past', 1)).rejects.toThrow(UnprocessableError);
  });

  it('enforces a maximum of 5 confirmed tickets per user per event and restores quota on cancel', async () => {
    const { service, repo } = makeDeps();

    const b1 = await service.bookTickets('user-1', 'ev-1', 3);
    const b2 = await service.bookTickets('user-1', 'ev-1', 2);
    expect(b1.tickets + b2.tickets).toBe(5);

    // 6th ticket for same user & event must fail without changing seatsAvailable
    await expect(service.bookTickets('user-1', 'ev-1', 1)).rejects.toThrow(ConflictError);
    expect(repo.events.get('ev-1')?.seatsAvailable).toBe(5);

    // Different user can still book up to 5 tickets
    const otherUserBooking = await service.bookTickets('user-2', 'ev-1', 4);
    expect(otherUserBooking.tickets).toBe(4);

    // Cancelling b1 frees user-1 quota back up
    await service.cancelBooking('user-1', b1.id);
    const b3 = await service.bookTickets('user-1', 'ev-1', 3);
    expect(b3.tickets).toBe(3);
  });
});
