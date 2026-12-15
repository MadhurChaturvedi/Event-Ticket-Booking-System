import { addSeatsSchema, bookTicketsSchema } from '../../src/schemas/bookingSchemas';

describe('Booking Zod schemas', () => {
  it('accepts positive integer ticket counts up to 5', () => {
    expect(bookTicketsSchema.parse({ tickets: 1 })).toEqual({ tickets: 1 });
    expect(bookTicketsSchema.parse({ tickets: 5 })).toEqual({ tickets: 5 });
  });

  it('rejects 6, 1.5, "2", 0, -1, null, missing, and NaN', () => {
    const invalidInputs: unknown[] = [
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
      expect(bookTicketsSchema.safeParse(payload).success).toBe(false);
    }
  });

  it('validates positive integer seats for addSeatsSchema', () => {
    expect(addSeatsSchema.parse({ seats: 50 })).toEqual({ seats: 50 });
    expect(addSeatsSchema.safeParse({ seats: 0 }).success).toBe(false);
    expect(addSeatsSchema.safeParse({ seats: -10 }).success).toBe(false);
    expect(addSeatsSchema.safeParse({ seats: '10' }).success).toBe(false);
  });
});
