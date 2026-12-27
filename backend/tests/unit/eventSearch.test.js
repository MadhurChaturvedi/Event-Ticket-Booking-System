'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const cacheService_1 = require('../../src/infra/cacheService');
const regex_1 = require('../../src/infra/regex');
const eventSchemas_1 = require('../../src/schemas/eventSchemas');
const EventService_1 = require('../../src/services/EventService');
class StubCacheRedis {
  kv = new Map();
  async get(key) {
    return this.kv.get(key) ?? null;
  }
  async set(key, value) {
    this.kv.set(key, value);
    return 'OK';
  }
  async incr(key) {
    const next = Number(this.kv.get(key) ?? '0') + 1;
    this.kv.set(key, String(next));
    return next;
  }
}
describe('Event search schema, regex escaping, and cached EventService search', () => {
  it('treats empty query parameters as undefined and parses combinable filters', () => {
    const parsedEmpty = eventSchemas_1.searchEventsQuerySchema.parse({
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
    const parsedFull = eventSchemas_1.searchEventsQuerySchema.parse({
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
    const escaped = (0, regex_1.escapeRegex)('C++ (VIP) [2026]?.*');
    const regex = new RegExp(escaped, 'i');
    expect(regex.test('Welcome to C++ (VIP) [2026]?.* Night')).toBe(true);
    expect(regex.test('Cpp VIP 2026')).toBe(false);
  });
  it('serves search results from Redis cache on hit and invalidates on event mutation', async () => {
    const sampleEvent = {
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
    const searchUpcomingMock = jest.fn().mockResolvedValue({ items: [sampleEvent], total: 1 });
    const repo = {
      create: jest.fn(async (d) => ({
        ...sampleEvent,
        ...d,
        id: 'ev-2',
      })),
      findById: jest.fn(async () => sampleEvent),
      findUpcoming: jest.fn(async () => ({ items: [sampleEvent], total: 1 })),
      searchUpcoming: searchUpcomingMock,
      updateById: jest.fn(async (_id, _d) => sampleEvent),
      deleteById: jest.fn(async () => true),
    };
    const cache = new cacheService_1.CacheService(new StubCacheRedis(), {
      warn: jest.fn(),
    });
    const service = new EventService_1.EventService(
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
