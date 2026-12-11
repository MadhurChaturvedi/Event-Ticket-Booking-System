import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingsApi from '../api/bookingsApi';
import { ToastProvider } from '../components/layout/ToastProvider';
import { MyBookingsPage } from '../pages/MyBookingsPage';
import { BookingItem, EventItem } from '../types/api';

vi.mock('../api/bookingsApi');

const sampleEvent: EventItem = {
  id: 'ev-1',
  eventCode: 'CONF-1',
  name: 'Tech Summit',
  venue: 'Hall A',
  category: 'conference',
  dateTime: new Date(Date.now() + 86400_000).toISOString(),
  ticketPrice: 750,
  totalSeats: 100,
  seatsAvailable: 90,
  createdBy: 'admin-1',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('MyBookingsPage cancel flow', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('shows Cancel button only when canCancel is true and confirms via dialog', async () => {
    const user = userEvent.setup();

    const bookings: BookingItem[] = [
      {
        id: 'b-active',
        userId: 'u-1',
        eventId: 'ev-1',
        tickets: 2,
        unitPrice: 750,
        totalPrice: 1500,
        bookedAt: new Date().toISOString(),
        status: 'confirmed',
        cancelledAt: null,
        canCancel: true,
        event: sampleEvent,
      },
      {
        id: 'b-old',
        userId: 'u-1',
        eventId: 'ev-2',
        tickets: 1,
        unitPrice: 300,
        totalPrice: 300,
        bookedAt: new Date().toISOString(),
        status: 'cancelled',
        cancelledAt: new Date().toISOString(),
        canCancel: false,
        event: { ...sampleEvent, id: 'ev-2', name: 'Old Theatre', eventCode: 'THEA-1' },
      },
    ];

    vi.mocked(bookingsApi.fetchMyBookings).mockResolvedValue(bookings);
    vi.mocked(bookingsApi.cancelBooking).mockResolvedValue({
      ...bookings[0],
      status: 'cancelled',
      canCancel: false,
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <MemoryRouter>
            <MyBookingsPage />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Tech Summit')).toBeInTheDocument();
      expect(screen.getByText('Old Theatre')).toBeInTheDocument();
    });

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /yes, cancel booking/i }));

    await waitFor(() => {
      expect(bookingsApi.cancelBooking).toHaveBeenCalledWith('b-active');
    });
  });
});
