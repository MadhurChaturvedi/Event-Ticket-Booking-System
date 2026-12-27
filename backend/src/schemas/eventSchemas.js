'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.eventIdParamsSchema =
  exports.searchEventsQuerySchema =
  exports.listEventsQuerySchema =
  exports.updateEventSchema =
  exports.createEventSchema =
  exports.EVENT_CATEGORIES =
    void 0;
const zod_1 = require('zod');
exports.EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];
const nonNegativeDecimalPrice = zod_1.z
  .number()
  .finite()
  .min(0, 'Ticket price must be non-negative')
  .refine((val) => {
    const str = val.toString();
    const parts = str.split('.');
    return parts.length === 1 || parts[1].length <= 2;
  }, 'Ticket price cannot have more than 2 decimal places');
exports.createEventSchema = zod_1.z
  .object({
    eventCode: zod_1.z
      .string()
      .trim()
      .min(2, 'Event code must be at least 2 characters')
      .max(32)
      .transform((val) => val.toUpperCase()),
    name: zod_1.z.string().trim().min(2, 'Event name must be at least 2 characters').max(140),
    venue: zod_1.z.string().trim().min(2, 'Venue must be at least 2 characters').max(140),
    category: zod_1.z.enum(exports.EVENT_CATEGORIES),
    dateTime: zod_1.z.coerce
      .date()
      .refine((d) => !Number.isNaN(d.getTime()), 'Invalid ISO date-time'),
    ticketPrice: nonNegativeDecimalPrice,
    totalSeats: zod_1.z.number().int('totalSeats must be an integer').min(0),
  })
  .strip();
exports.updateEventSchema = zod_1.z
  .object({
    eventCode: zod_1.z
      .string()
      .trim()
      .min(2)
      .max(32)
      .transform((val) => val.toUpperCase())
      .optional(),
    name: zod_1.z.string().trim().min(2).max(140).optional(),
    venue: zod_1.z.string().trim().min(2).max(140).optional(),
    category: zod_1.z.enum(exports.EVENT_CATEGORIES).optional(),
    dateTime: zod_1.z.coerce
      .date()
      .refine((d) => !Number.isNaN(d.getTime()), 'Invalid ISO date-time')
      .optional(),
    ticketPrice: nonNegativeDecimalPrice.optional(),
  })
  .strip();
exports.listEventsQuerySchema = zod_1.z.object({
  page: zod_1.z.coerce.number().int().min(1).default(1),
  limit: zod_1.z.coerce.number().int().min(1).max(100).default(12),
});
const optionalTrimmedString = zod_1.z.preprocess((val) => {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}, zod_1.z.string().max(140).optional());
const optionalCategory = zod_1.z.preprocess((val) => {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}, zod_1.z.enum(exports.EVENT_CATEGORIES).optional());
const optionalDate = zod_1.z.preprocess(
  (val) => {
    if (typeof val !== 'string') return undefined;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  },
  zod_1.z.coerce
    .date()
    .refine((d) => !Number.isNaN(d.getTime()), 'Invalid date')
    .optional(),
);
const optionalPrice = zod_1.z.preprocess((val) => {
  if (val === '' || val === undefined || val === null) return undefined;
  if (typeof val === 'string' && val.trim() === '') return undefined;
  return val;
}, zod_1.z.coerce.number().pipe(nonNegativeDecimalPrice).optional());
const optionalPositiveInt = (fallback, max) =>
  zod_1.z.preprocess(
    (val) => {
      if (val === '' || val === undefined || val === null) return undefined;
      if (typeof val === 'string' && val.trim() === '') return undefined;
      return val;
    },
    (max
      ? zod_1.z.coerce.number().int().min(1).max(max)
      : zod_1.z.coerce.number().int().min(1)
    ).default(fallback),
  );
exports.searchEventsQuerySchema = zod_1.z.object({
  name: optionalTrimmedString,
  venue: optionalTrimmedString,
  category: optionalCategory,
  dateFrom: optionalDate,
  dateTo: optionalDate,
  priceMin: optionalPrice,
  priceMax: optionalPrice,
  page: optionalPositiveInt(1),
  limit: optionalPositiveInt(12, 100),
});
exports.eventIdParamsSchema = zod_1.z.object({
  id: zod_1.z.string().trim().min(1),
});
