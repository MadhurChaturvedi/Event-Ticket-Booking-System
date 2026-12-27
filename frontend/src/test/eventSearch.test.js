import { jsx as _jsx } from 'react/jsx-runtime';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingsApi from '../api/bookingsApi';
import * as eventsApi from '../api/eventsApi';
import { ToastProvider } from '../components/layout/ToastProvider';
import { EventsPage } from '../pages/EventsPage';
vi.mock('../api/eventsApi');
vi.mock('../api/bookingsApi');
describe('EventsPage search and category filters', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(bookingsApi.fetchMyBookings).mockResolvedValue([]);
  });
  it('loads upcoming events and calls searchEvents when typing search query or choosing category', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.fetchUpcomingEvents).mockResolvedValue({
      events: [
        {
          id: 'ev-1',
          eventCode: 'JAZZ-1',
          name: 'Midnight Jazz',
          venue: 'Blue Note',
          category: 'concert',
          dateTime: new Date(Date.now() + 86400_000).toISOString(),
          ticketPrice: 600,
          totalSeats: 80,
          seatsAvailable: 40,
          createdBy: 'admin-1',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      pagination: { page: 1, limit: 9, total: 1, totalPages: 1 },
    });
    vi.mocked(eventsApi.searchEvents).mockResolvedValue({
      events: [],
      pagination: { page: 1, limit: 9, total: 0, totalPages: 1 },
    });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      _jsx(QueryClientProvider, {
        client: qc,
        children: _jsx(ToastProvider, {
          children: _jsx(MemoryRouter, { children: _jsx(EventsPage, {}) }),
        }),
      }),
    );
    await waitFor(() => {
      expect(screen.getByText('Midnight Jazz')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Concert' }));
    await user.type(screen.getByLabelText('Event'), 'Jazz');
    await waitFor(() => {
      expect(eventsApi.searchEvents).toHaveBeenCalledWith(
        expect.objectContaining({
          category: 'concert',
          name: 'Jazz',
        }),
      );
    });
  });
});
