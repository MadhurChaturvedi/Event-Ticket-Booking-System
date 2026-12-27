'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const eventSchemas_1 = require('../../src/schemas/eventSchemas');
describe('Event Zod schemas', () => {
  it('normalises eventCode to trimmed UPPERCASE and parses ISO dateTime', () => {
    const futureIso = new Date(Date.now() + 86400_000).toISOString();
    const parsed = eventSchemas_1.createEventSchema.parse({
      eventCode: '  rock-2026  ',
      name: '  Rock Night  ',
      venue: '  DY Patil Stadium  ',
      category: 'concert',
      dateTime: futureIso,
      ticketPrice: 1499.5,
      totalSeats: 500,
    });
    expect(parsed.eventCode).toBe('ROCK-2026');
    expect(parsed.name).toBe('Rock Night');
    expect(parsed.venue).toBe('DY Patil Stadium');
    expect(parsed.dateTime).toBeInstanceOf(Date);
    expect(parsed.ticketPrice).toBe(1499.5);
    expect(parsed.totalSeats).toBe(500);
  });
  it('rejects invalid category, negative price, or fractional seats', () => {
    const futureIso = new Date(Date.now() + 86400_000).toISOString();
    expect(
      eventSchemas_1.createEventSchema.safeParse({
        eventCode: 'CONF-1',
        name: 'Tech Conf',
        venue: 'Hall A',
        category: 'festival',
        dateTime: futureIso,
        ticketPrice: 100,
        totalSeats: 10,
      }).success,
    ).toBe(false);
    expect(
      eventSchemas_1.createEventSchema.safeParse({
        eventCode: 'CONF-1',
        name: 'Tech Conf',
        venue: 'Hall A',
        category: 'conference',
        dateTime: futureIso,
        ticketPrice: -5,
        totalSeats: 10,
      }).success,
    ).toBe(false);
    expect(
      eventSchemas_1.createEventSchema.safeParse({
        eventCode: 'CONF-1',
        name: 'Tech Conf',
        venue: 'Hall A',
        category: 'conference',
        dateTime: futureIso,
        ticketPrice: 100,
        totalSeats: 10.5,
      }).success,
    ).toBe(false);
  });
  it('strips seatsAvailable and totalSeats from updateEventSchema', () => {
    const parsed = eventSchemas_1.updateEventSchema.parse({
      eventCode: '  upd-1 ',
      name: 'Updated Name',
      seatsAvailable: 999,
      totalSeats: 999,
    });
    expect(parsed.eventCode).toBe('UPD-1');
    expect(parsed.name).toBe('Updated Name');
    expect('seatsAvailable' in parsed).toBe(false);
    expect('totalSeats' in parsed).toBe(false);
  });
  it('applies pagination defaults on listEventsQuerySchema', () => {
    const parsed = eventSchemas_1.listEventsQuerySchema.parse({});
    expect(parsed).toEqual({ page: 1, limit: 12 });
  });
});
