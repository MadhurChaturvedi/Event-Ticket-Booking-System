import { BookingStatus } from '../models/Booking';
import { BookingWithEventEntity } from '../repositories/interfaces/IBookingRepository';
import { EventDto, toEventDto } from './eventMapper';
import { toMajorUnits } from './moneyMapper';

export interface BookingDto {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
  canCancel: boolean;
  event: EventDto;
}

/**
 * Maps internal BookingWithEventEntity to API BookingDto with decimal prices, ISO dates, and canCancel flag.
 */
export function toBookingDto(entity: BookingWithEventEntity, now = new Date()): BookingDto {
  const canCancel =
    entity.status === 'confirmed' && entity.event.dateTime.getTime() > now.getTime();

  return {
    id: entity.id,
    userId: entity.userId,
    eventId: entity.eventId,
    tickets: entity.tickets,
    unitPrice: toMajorUnits(entity.unitPriceMinor),
    totalPrice: toMajorUnits(entity.totalPriceMinor),
    bookedAt: entity.bookedAt.toISOString(),
    status: entity.status,
    cancelledAt: entity.cancelledAt ? entity.cancelledAt.toISOString() : null,
    canCancel,
    event: toEventDto(entity.event),
  };
}
