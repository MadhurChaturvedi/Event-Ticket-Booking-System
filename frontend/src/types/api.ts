export type UserRole = 'user' | 'admin';

export const MAX_TICKETS_PER_EVENT = 5;

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';

export interface EventItem {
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

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface EventsListResponse {
  events: EventItem[];
  pagination: PaginationMeta;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingItem {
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
  event: EventItem;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Array<{ path?: string; message: string }>;
  };
}
