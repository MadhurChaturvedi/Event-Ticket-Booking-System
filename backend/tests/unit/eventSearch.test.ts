import { Logger } from 'pino';
import { CacheService, ICacheRedisStore } from '../../src/infra/cacheService';
import { escapeRegex } from '../../src/infra/regex';
import {
  CreateEventData,
  EventEntity,
  IEventRepository,
  PaginatedEventsResult,
  SearchEventsFilter,
  UpdateEventData,
} from '../../src/repositories/interfaces/IEventRepository';
import { searchEventsQuerySchema } from '../../src/schemas/eventSchemas';
import { EventService } from '../../src/services/EventService';

class StubCacheRedis implements ICacheRedisStore {
  public kv = new Map<string, string>();
  async get(key: string) {
    return this.kv.get(key) ?? null;
  }
  async set(key: string, value: string) {
    this.kv.set(key, value);
    return 'OK' as const;
  }
  async incr(key: string) {
    const next = Number(this.kv.get(key) ?? '0') + 1;
    this.kv.set(key, String(next));
    return next;
  }
}

describe('Event search schema, regex escaping, and cached EventService search', () => {
  it('treats empty query parameters as undefined and parses combinable filters', () => {
    const parsedEmpty = searchEventsQuerySchema.parse({
      name: '',
      venue: '   ',
      category: '',
      dateFrom: '',
      dateTo: '',
      priceMin: '',
      priceMax: '',
      page: '',
      limit: '',
    });

    expect(parsedEmpty).toEqual({
      name: undefined,
      venue: undefined,
      category: undefined,
      dateFrom: undefined,
      dateTo: undefined,
      priceMin: undefined,
      priceMax: undefined,
      page: 1,
      limit: 12,
    });

    const parsedFull = searchEventsQuerySchema.parse({
      name: 'Rock',
      category: 'concert',
      priceMin: '100.5',
      priceMax: '500',
      page: '2',
      limit: '6',
    });

    expect(parsedFull).toMatchObject({
      name: 'Rock',
      category: 'concert',
      priceMin: 100.5,
      priceMax: 500,
      page: 2,
      limit: 6,
    });
  });

  it('escapes regex metacharacters safely', () => {
    const escaped = escapeRegex('C++ (VIP) [2026]?.*');
    const regex = new RegExp(escaped, 'i');
    expect(regex.test('Welcome to C++ (VIP) [2026]?.* Night')).toBe(true);
    expect(regex.test('Cpp VIP 2026')).toBe(false);
  });

  it('serves search results from Redis cache on hit and invalidates on event mutation', async () => {
    const sampleEvent: EventEntity = {
      id: 'ev-1',
      eventCode: 'ROCK-1',
      name: 'Rock Night',
      venue: 'Arena',
      category: 'concert',
      dateTime: new Date(Date.now() + 86400_000),
      ticketPriceMinor: 50000,
      totalSeats: 100,
      seatsAvailable: 100,
      createdBy: 'admin-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const searchUpcomingMock = jest
      .fn<Promise<PaginatedEventsResult>, [SearchEventsFilter, number, number, Date]>()
      .mockResolvedValue({ items: [sampleEvent], total: 1 });

    const repo: IEventRepository = {
      create: jest.fn(async (d: CreateEventData) => ({
        ...sampleEvent,
        ...d,
        id: 'ev-2',
      })),
      findById: jest.fn(async () => sampleEvent),
      findUpcoming: jest.fn(async () => ({ items: [sampleEvent], total: 1 })),
      searchUpcoming: searchUpcomingMock,
      updateById: jest.fn(async (_id: string, _d: UpdateEventData) => sampleEvent),
      deleteById: jest.fn(async () => true),
    };

    const cache = new CacheService(new StubCacheRedis(), {
      warn: jest.fn(),
    } as unknown as Logger);

    const service = new EventService(
      repo,
      { hasConfirmedBookingsForEvent: async () => false },
      cache,
    );

    // First call: cache miss -> hits repo
    const first = await service.searchEvents({ name: 'Rock', page: 1, limit: 12 });
    expect(first.events).toHaveLength(1);
    expect(searchUpcomingMock).toHaveBeenCalledTimes(1);

    // Second call: cache hit -> does NOT hit repo
    const second = await service.searchEvents({ name: 'Rock', page: 1, limit: 12 });
    expect(second.events).toHaveLength(1);
    expect(searchUpcomingMock).toHaveBeenCalledTimes(1);

    // Mutation bumps version -> next search misses old cache and hits repo
    await service.updateEvent('ev-1', { name: 'Rock Night Updated' });
    await service.searchEvents({ name: 'Rock', page: 1, limit: 12 });
    expect(searchUpcomingMock).toHaveBeenCalledTimes(2);
  });
});
