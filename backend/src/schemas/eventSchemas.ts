import { z } from 'zod';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

const nonNegativeDecimalPrice = z
  .number()
  .finite()
  .min(0, 'Ticket price must be non-negative')
  .refine((val) => {
    const str = val.toString();
    const parts = str.split('.');
    return parts.length === 1 || parts[1].length <= 2;
  }, 'Ticket price cannot have more than 2 decimal places');

export const createEventSchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .min(2, 'Event code must be at least 2 characters')
      .max(32)
      .transform((val) => val.toUpperCase()),
    name: z.string().trim().min(2, 'Event name must be at least 2 characters').max(140),
    venue: z.string().trim().min(2, 'Venue must be at least 2 characters').max(140),
    category: z.enum(EVENT_CATEGORIES),
    dateTime: z.coerce.date().refine((d) => !Number.isNaN(d.getTime()), 'Invalid ISO date-time'),
    ticketPrice: nonNegativeDecimalPrice,
    totalSeats: z.number().int('totalSeats must be an integer').min(0),
  })
  .strip();

export const updateEventSchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .min(2)
      .max(32)
      .transform((val) => val.toUpperCase())
      .optional(),
    name: z.string().trim().min(2).max(140).optional(),
    venue: z.string().trim().min(2).max(140).optional(),
    category: z.enum(EVENT_CATEGORIES).optional(),
    dateTime: z.coerce
      .date()
      .refine((d) => !Number.isNaN(d.getTime()), 'Invalid ISO date-time')
      .optional(),
    ticketPrice: nonNegativeDecimalPrice.optional(),
  })
  .strip();

export const listEventsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

export const eventIdParamsSchema = z.object({
  id: z.string().trim().min(1),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
