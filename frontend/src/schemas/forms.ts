import { z } from 'zod';

export const loginFormSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const registerFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const eventFormSchema = z.object({
  eventCode: z.string().trim().min(2, 'Code must be at least 2 characters').max(32),
  name: z.string().trim().min(2, 'Event name is required').max(140),
  venue: z.string().trim().min(2, 'Venue is required').max(140),
  category: z.enum(['concert', 'conference', 'sports', 'theatre']),
  dateTime: z.string().min(1, 'Date and time is required'),
  ticketPrice: z.coerce.number().min(0, 'Ticket price cannot be negative'),
  totalSeats: z.coerce
    .number()
    .int('Seats must be a whole number')
    .min(1, 'At least 1 seat required'),
});

export const addSeatsFormSchema = z.object({
  seats: z.coerce.number().int('Enter a whole number').min(1, 'Add at least 1 seat'),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type RegisterFormValues = z.infer<typeof registerFormSchema>;
export type EventFormValues = z.infer<typeof eventFormSchema>;
export type AddSeatsFormValues = z.infer<typeof addSeatsFormSchema>;
