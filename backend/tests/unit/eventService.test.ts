import { ConflictError, NotFoundError } from '../../src/errors/AppError';
import {
  CreateEventData,
  EventEntity,
  IEventRepository,
  PaginatedEventsResult,
  UpdateEventData,
} from '../../src/repositories/interfaces/IEventRepository';
import { EventService, IConfirmedBookingChecker } from '../../src/services/EventService';

class FakeEventRepository implements IEventRepository {
  public events: EventEntity[] = [];
  private seq = 1;

  async create(data: CreateEventData): Promise<EventEntity> {
    const code = data.eventCode.trim().toUpperCase();
    if (this.events.some((e) => e.eventCode === code)) {
      throw new ConflictError('EVENT_CODE_EXISTS', 'An event with this code already exists');
    }
    const now = new Date();
    const entity: EventEntity = {
      id: `event-${this.seq++}`,
      eventCode: code,
      name: data.name,
      venue: data.venue,
      category: data.category,
      dateTime: data.dateTime,
      ticketPriceMinor: data.ticketPriceMinor,
      totalSeats: data.totalSeats,
      seatsAvailable: data.seatsAvailable,
      createdBy: data.createdBy,
      createdAt: now,
      updatedAt: now,
    };
    this.events.push(entity);
    return entity;
  }

  async findById(id: string): Promise<EventEntity | null> {
    return this.events.find((e) => e.id === id) ?? null;
  }

  async findUpcoming(page: number, limit: number, now: Date): Promise<PaginatedEventsResult> {
    const upcoming = this.events
      .filter((e) => e.dateTime.getTime() > now.getTime())
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());
    const start = (page - 1) * limit;
    return {
      items: upcoming.slice(start, start + limit),
      total: upcoming.length,
    };
  }

  async searchUpcoming(
    _filter: unknown,
    page: number,
    limit: number,
    now: Date,
  ): Promise<PaginatedEventsResult> {
    return this.findUpcoming(page, limit, now);
  }

  async updateById(id: string, data: UpdateEventData): Promise<EventEntity | null> {
    const idx = this.events.findIndex((e) => e.id === id);
    if (idx === -1) return null;

    if (data.eventCode) {
      const code = data.eventCode.trim().toUpperCase();
      if (this.events.some((e, i) => i !== idx && e.eventCode === code)) {
        throw new ConflictError('EVENT_CODE_EXISTS', 'An event with this code already exists');
      }
    }

    const existing = this.events[idx];
    const updated: EventEntity = {
      ...existing,
      eventCode: data.eventCode ? data.eventCode.trim().toUpperCase() : existing.eventCode,
      name: data.name ?? existing.name,
      venue: data.venue ?? existing.venue,
      category: data.category ?? existing.category,
      dateTime: data.dateTime ?? existing.dateTime,
      ticketPriceMinor: data.ticketPriceMinor ?? existing.ticketPriceMinor,
      updatedAt: new Date(),
    };
    this.events[idx] = updated;
    return updated;
  }

  async deleteById(id: string): Promise<boolean> {
    const idx = this.events.findIndex((e) => e.id === id);
    if (idx === -1) return false;
    this.events.splice(idx, 1);
    return true;
  }
}

describe('EventService', () => {
  function makeService(hasConfirmed = false) {
    const eventRepo = new FakeEventRepository();
    const bookingChecker: IConfirmedBookingChecker = {
      hasConfirmedBookingsForEvent: jest.fn().mockResolvedValue(hasConfirmed),
    };
    const service = new EventService(eventRepo, bookingChecker);
    return { service, eventRepo, bookingChecker };
  }

  it('creates an event with integer minor price and matching seatsAvailable', async () => {
    const { service, eventRepo } = makeService();
    const future = new Date(Date.now() + 86400_000);

    const created = await service.createEvent(
      {
        eventCode: 'rock-01',
        name: 'Rock Concert',
        venue: 'Mumbai Arena',
        category: 'concert',
        dateTime: future,
        ticketPrice: 799.5,
        totalSeats: 200,
      },
      'admin-1',
    );

    expect(created.eventCode).toBe('ROCK-01');
    expect(created.ticketPrice).toBe(799.5);
    expect(created.totalSeats).toBe(200);
    expect(created.seatsAvailable).toBe(200);
    expect(eventRepo.events[0].ticketPriceMinor).toBe(79950);
  });

  it('rejects duplicate eventCode on create and update with ConflictError', async () => {
    const { service } = makeService();
    const future = new Date(Date.now() + 86400_000);

    await service.createEvent(
      {
        eventCode: 'CONF-1',
        name: 'Conf One',
        venue: 'Hall 1',
        category: 'conference',
        dateTime: future,
        ticketPrice: 100,
        totalSeats: 50,
      },
      'admin-1',
    );

    await expect(
      service.createEvent(
        {
          eventCode: 'conf-1',
          name: 'Conf Two',
          venue: 'Hall 2',
          category: 'conference',
          dateTime: future,
          ticketPrice: 200,
          totalSeats: 50,
        },
        'admin-1',
      ),
    ).rejects.toThrow(ConflictError);

    const second = await service.createEvent(
      {
        eventCode: 'CONF-2',
        name: 'Conf Two',
        venue: 'Hall 2',
        category: 'conference',
        dateTime: future,
        ticketPrice: 200,
        totalSeats: 50,
      },
      'admin-1',
    );

    await expect(service.updateEvent(second.id, { eventCode: 'CONF-1' })).rejects.toThrow(
      ConflictError,
    );
  });

  it('lists only upcoming events sorted ascending by dateTime with pagination', async () => {
    const { service } = makeService();
    const past = new Date(Date.now() - 86400_000);
    const soon = new Date(Date.now() + 3600_000);
    const later = new Date(Date.now() + 7200_000);

    await service.createEvent(
      {
        eventCode: 'PAST-1',
        name: 'Past Event',
        venue: 'Old Hall',
        category: 'theatre',
        dateTime: past,
        ticketPrice: 50,
        totalSeats: 10,
      },
      'admin-1',
    );
    await service.createEvent(
      {
        eventCode: 'LATER-1',
        name: 'Later Event',
        venue: 'Hall B',
        category: 'sports',
        dateTime: later,
        ticketPrice: 150,
        totalSeats: 20,
      },
      'admin-1',
    );
    await service.createEvent(
      {
        eventCode: 'SOON-1',
        name: 'Soon Event',
        venue: 'Hall A',
        category: 'concert',
        dateTime: soon,
        ticketPrice: 100,
        totalSeats: 30,
      },
      'admin-1',
    );

    const res = await service.listUpcomingEvents({ page: 1, limit: 10 });
    expect(res.events.map((e) => e.eventCode)).toEqual(['SOON-1', 'LATER-1']);
    expect(res.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 2,
      totalPages: 1,
    });
  });

  it('throws NotFoundError when updating or deleting non-existent event', async () => {
    const { service } = makeService();
    await expect(service.updateEvent('missing-id', { name: 'X' })).rejects.toThrow(NotFoundError);
    await expect(service.deleteEvent('missing-id')).rejects.toThrow(NotFoundError);
  });

  it('rejects delete with ConflictError when event has confirmed bookings', async () => {
    const { service } = makeService(true);
    const created = await service.createEvent(
      {
        eventCode: 'BOOKED-1',
        name: 'Booked Show',
        venue: 'Stage 1',
        category: 'theatre',
        dateTime: new Date(Date.now() + 86400_000),
        ticketPrice: 300,
        totalSeats: 40,
      },
      'admin-1',
    );

    await expect(service.deleteEvent(created.id)).rejects.toThrow(ConflictError);
  });
});
