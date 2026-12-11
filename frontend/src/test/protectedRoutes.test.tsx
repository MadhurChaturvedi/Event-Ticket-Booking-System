import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/authApi';
import { AdminRoute } from '../auth/AdminRoute';
import { AuthProvider } from '../auth/AuthContext';
import { ProtectedRoute } from '../auth/ProtectedRoute';

vi.mock('../api/authApi');

describe('ProtectedRoute and AdminRoute', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('redirects unauthenticated users to /login', async () => {
    vi.mocked(authApi.refreshRequest).mockRejectedValue(new Error('No session'));

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/bookings']}>
          <Routes>
            <Route path="/login" element={<h1>Login Screen</h1>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/bookings" element={<h1>My Bookings</h1>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Login Screen')).toBeInTheDocument();
    });
  });

  it('redirects non-admin authenticated user away from /admin', async () => {
    vi.mocked(authApi.refreshRequest).mockResolvedValue({
      accessToken: 'tok',
      user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route path="/" element={<h1>Home Events</h1>} />
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<h1>Admin Studio</h1>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Home Events')).toBeInTheDocument();
    });
  });

  it('renders /admin for admin users', async () => {
    vi.mocked(authApi.refreshRequest).mockResolvedValue({
      accessToken: 'tok',
      user: { id: 'a1', name: 'Boss', email: 'admin@example.com', role: 'admin' },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route path="/" element={<h1>Home Events</h1>} />
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<h1>Admin Studio</h1>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Admin Studio')).toBeInTheDocument();
    });
  });
});
