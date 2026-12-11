import { z } from 'zod';

export const bookTicketsSchema = z
  .object({
    tickets: z
      .number({
        required_error: 'tickets is required',
        invalid_type_error: 'tickets must be an integer',
      })
      .int('tickets must be an integer')
      .min(1, 'tickets must be at least 1'),
  })
  .strip();

export const addSeatsSchema = z
  .object({
    seats: z
      .number({
        required_error: 'seats is required',
        invalid_type_error: 'seats must be an integer',
      })
      .int('seats must be an integer')
      .min(1, 'seats must be at least 1'),
  })
  .strip();

export const bookingIdParamsSchema = z.object({
  id: z.string().trim().min(1),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
