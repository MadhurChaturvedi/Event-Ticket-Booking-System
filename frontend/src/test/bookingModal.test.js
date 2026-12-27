import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from 'react/jsx-runtime';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingsApi from '../api/bookingsApi';
import { BookingModal } from '../components/events/BookingModal';
import { EventCard } from '../components/events/EventCard';
import { ToastProvider } from '../components/layout/ToastProvider';
vi.mock('../api/bookingsApi');
function renderWithProviders(ui) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(ui, {
    wrapper: ({ children }) =>
      _jsx(QueryClientProvider, {
        client: qc,
        children: _jsx(ToastProvider, { children: children }),
      }),
  });
}
const baseEvent = {
  id: 'ev-1',
  eventCode: 'ROCK-1',
  name: 'Indie Rock Night',
  venue: 'Mumbai Arena',
  category: 'concert',
  dateTime: new Date(Date.now() + 86400_000).toISOString(),
  ticketPrice: 500,
  totalSeats: 100,
  seatsAvailable: 3,
  createdBy: 'admin-1',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};
describe('BookingModal and EventCard disabled states', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  it('updates ticket quantity via stepper up to seatsAvailable and updates live total', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    vi.mocked(bookingsApi.bookTickets).mockResolvedValue({
      id: 'b-1',
      userId: 'u-1',
      eventId: 'ev-1',
      tickets: 3,
      unitPrice: 500,
      totalPrice: 1500,
      bookedAt: new Date().toISOString(),
      status: 'confirmed',
      cancelledAt: null,
      canCancel: true,
      event: baseEvent,
    });
    renderWithProviders(_jsx(BookingModal, { event: baseEvent, onClose: onClose }));
    const incBtn = screen.getByRole('button', { name: /increase ticket quantity/i });
    const decBtn = screen.getByRole('button', { name: /decrease ticket quantity/i });
    expect(decBtn).toBeDisabled();
    expect(screen.getByTestId('ticket-quantity')).toHaveTextContent('1');
    expect(screen.getByTestId('booking-total')).toHaveTextContent('500');
    await user.click(incBtn);
    expect(screen.getByTestId('ticket-quantity')).toHaveTextContent('2');
    expect(screen.getByTestId('booking-total')).toHaveTextContent('1,000');
    await user.click(incBtn);
    expect(screen.getByTestId('ticket-quantity')).toHaveTextContent('3');
    expect(incBtn).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    await waitFor(() => {
      expect(bookingsApi.bookTickets).toHaveBeenCalledWith('ev-1', 3, expect.any(String));
      expect(onClose).toHaveBeenCalled();
    });
  });
  it('shows disabled Sold out, Event started, and Limit reached buttons on EventCard while keeping Book more active below 5', () => {
    const soldOutEvent = { ...baseEvent, seatsAvailable: 0 };
    const startedEvent = {
      ...baseEvent,
      id: 'ev-2',
      dateTime: new Date(Date.now() - 60_000).toISOString(),
    };
    const partiallyBookedEvent = {
      ...baseEvent,
      id: 'ev-3',
      seatsAvailable: 5,
    };
    const maxedOutEvent = {
      ...baseEvent,
      id: 'ev-4',
      seatsAvailable: 20,
    };
    renderWithProviders(
      _jsxs(_Fragment, {
        children: [
          _jsx(EventCard, { event: soldOutEvent, onBookClick: vi.fn() }),
          _jsx(EventCard, { event: startedEvent, onBookClick: vi.fn() }),
          _jsx(EventCard, { event: partiallyBookedEvent, bookedCount: 2, onBookClick: vi.fn() }),
          _jsx(EventCard, { event: maxedOutEvent, bookedCount: 5, onBookClick: vi.fn() }),
        ],
      }),
    );
    const soldOutBtn = screen.getByRole('button', { name: 'Sold out' });
    const startedBtn = screen.getByRole('button', { name: 'Event started' });
    const bookMoreBtn = screen.getByRole('button', { name: 'Book more' });
    const limitReachedBtn = screen.getByRole('button', { name: 'Limit reached (5/5)' });
    expect(soldOutBtn).toBeDisabled();
    expect(startedBtn).toBeDisabled();
    expect(bookMoreBtn).toBeEnabled();
    expect(limitReachedBtn).toBeDisabled();
    expect(screen.getByText('Booked (2)')).toBeInTheDocument();
  });
  it('caps BookingModal stepper at remaining user quota out of 5 and disables submit at 5/5', async () => {
    const user = userEvent.setup();
    const abundantEvent = { ...baseEvent, seatsAvailable: 100 };
    const { rerender } = renderWithProviders(
      _jsx(BookingModal, { event: abundantEvent, alreadyBookedCount: 3, onClose: vi.fn() }),
    );
    const incBtn = screen.getByRole('button', { name: /increase ticket quantity/i });
    expect(screen.getByTestId('ticket-quantity')).toHaveTextContent('1');
    await user.click(incBtn);
    expect(screen.getByTestId('ticket-quantity')).toHaveTextContent('2');
    expect(incBtn).toBeDisabled();
    rerender(_jsx(BookingModal, { event: abundantEvent, alreadyBookedCount: 5, onClose: vi.fn() }));
    expect(screen.getByRole('button', { name: 'Limit reached (5/5)' })).toBeDisabled();
  });
});
