'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const bookingSchemas_1 = require('../../src/schemas/bookingSchemas');
describe('Booking Zod schemas', () => {
  it('accepts positive integer ticket counts up to 5', () => {
    expect(bookingSchemas_1.bookTicketsSchema.parse({ tickets: 1 })).toEqual({ tickets: 1 });
    expect(bookingSchemas_1.bookTicketsSchema.parse({ tickets: 5 })).toEqual({ tickets: 5 });
  });
  it('rejects 6, 1.5, "2", 0, -1, null, missing, and NaN', () => {
    const invalidInputs = [
      { tickets: 6 },
      { tickets: 1.5 },
      { tickets: '2' },
      { tickets: 0 },
      { tickets: -1 },
      { tickets: null },
      {},
      { tickets: Number.NaN },
    ];
    for (const payload of invalidInputs) {
      expect(bookingSchemas_1.bookTicketsSchema.safeParse(payload).success).toBe(false);
    }
  });
  it('validates positive integer seats for addSeatsSchema', () => {
    expect(bookingSchemas_1.addSeatsSchema.parse({ seats: 50 })).toEqual({ seats: 50 });
    expect(bookingSchemas_1.addSeatsSchema.safeParse({ seats: 0 }).success).toBe(false);
    expect(bookingSchemas_1.addSeatsSchema.safeParse({ seats: -10 }).success).toBe(false);
    expect(bookingSchemas_1.addSeatsSchema.safeParse({ seats: '10' }).success).toBe(false);
  });
});
