import { EventCategory } from '../../schemas/eventSchemas';

export interface EventEntity {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPriceMinor: number;
  totalSeats: number;
  seatsAvailable: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateEventData {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPriceMinor: number;
  totalSeats: number;
  seatsAvailable: number;
  createdBy: string;
}

export interface UpdateEventData {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  dateTime?: Date;
  ticketPriceMinor?: number;
}

export interface PaginatedEventsResult {
  items: EventEntity[];
  total: number;
}

export interface SearchEventsFilter {
  name?: string;
  venue?: string;
  category?: EventCategory;
  dateFrom?: Date;
  dateTo?: Date;
  priceMinMinor?: number;
  priceMaxMinor?: number;
}

export interface IEventRepository {
  create(data: CreateEventData): Promise<EventEntity>;
  findById(id: string): Promise<EventEntity | null>;
  findUpcoming(page: number, limit: number, now: Date): Promise<PaginatedEventsResult>;
  searchUpcoming(
    filter: SearchEventsFilter,
    page: number,
    limit: number,
    now: Date,
  ): Promise<PaginatedEventsResult>;
  updateById(id: string, data: UpdateEventData): Promise<EventEntity | null>;
  deleteById(id: string): Promise<boolean>;
}
