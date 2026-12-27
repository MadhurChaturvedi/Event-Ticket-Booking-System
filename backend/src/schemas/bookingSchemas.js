'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.bookingIdParamsSchema =
  exports.addSeatsSchema =
  exports.bookTicketsSchema =
  exports.MAX_TICKETS_PER_USER_PER_EVENT =
    void 0;
const zod_1 = require('zod');
exports.MAX_TICKETS_PER_USER_PER_EVENT = 5;
exports.bookTicketsSchema = zod_1.z
  .object({
    tickets: zod_1.z
      .number({
        required_error: 'tickets is required',
        invalid_type_error: 'tickets must be an integer',
      })
      .int('tickets must be an integer')
      .min(1, 'tickets must be at least 1')
      .max(
        exports.MAX_TICKETS_PER_USER_PER_EVENT,
        `You can book at most ${exports.MAX_TICKETS_PER_USER_PER_EVENT} tickets per booking`,
      ),
  })
  .strip();
exports.addSeatsSchema = zod_1.z
  .object({
    seats: zod_1.z
      .number({
        required_error: 'seats is required',
        invalid_type_error: 'seats must be an integer',
      })
      .int('seats must be an integer')
      .min(1, 'seats must be at least 1'),
  })
  .strip();
exports.bookingIdParamsSchema = zod_1.z.object({
  id: zod_1.z.string().trim().min(1),
});
