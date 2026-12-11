import { EventEntity } from '../repositories/interfaces/IEventRepository';
import { EventCategory } from '../schemas/eventSchemas';
import { toMajorUnits } from './moneyMapper';

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
  seatsAvailable: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Maps internal EventEntity (minor units + Date objects) to API EventDto (decimal price + ISO-8601).
 */
export function toEventDto(entity: EventEntity): EventDto {
  return {
    id: entity.id,
    eventCode: entity.eventCode,
    name: entity.name,
    venue: entity.venue,
    category: entity.category,
    dateTime: entity.dateTime.toISOString(),
    ticketPrice: toMajorUnits(entity.ticketPriceMinor),
    totalSeats: entity.totalSeats,
    seatsAvailable: entity.seatsAvailable,
    createdBy: entity.createdBy,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
