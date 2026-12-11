import { BookingStatus } from '../../models/Booking';
import { EventEntity } from './IEventRepository';

export interface BookingWithEventEntity {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPriceMinor: number;
  totalPriceMinor: number;
  bookedAt: Date;
  status: BookingStatus;
  cancelledAt: Date | null;
  idempotencyKey: string | null;
  event: EventEntity;
}

export interface BookTicketsParams {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
  idempotencyKey?: string;
}

export interface CancelBookingParams {
  bookingId: string;
  userId: string;
  now: Date;
}

export interface IBookingRepository {
  bookTicketsTransactional(params: BookTicketsParams): Promise<BookingWithEventEntity>;
  cancelBookingTransactional(params: CancelBookingParams): Promise<BookingWithEventEntity>;
  addSeatsToEvent(eventId: string, seats: number): Promise<EventEntity | null>;
  findUserBookings(userId: string): Promise<BookingWithEventEntity[]>;
  hasConfirmedBookingsForEvent(eventId: string): Promise<boolean>;
}
