import { jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime';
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
      _jsx(AuthProvider, {
        children: _jsx(MemoryRouter, {
          initialEntries: ['/bookings'],
          children: _jsxs(Routes, {
            children: [
              _jsx(Route, { path: '/login', element: _jsx('h1', { children: 'Login Screen' }) }),
              _jsx(Route, {
                element: _jsx(ProtectedRoute, {}),
                children: _jsx(Route, {
                  path: '/bookings',
                  element: _jsx('h1', { children: 'My Bookings' }),
                }),
              }),
            ],
          }),
        }),
      }),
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
      _jsx(AuthProvider, {
        children: _jsx(MemoryRouter, {
          initialEntries: ['/admin'],
          children: _jsxs(Routes, {
            children: [
              _jsx(Route, { path: '/', element: _jsx('h1', { children: 'Home Events' }) }),
              _jsx(Route, {
                element: _jsx(AdminRoute, {}),
                children: _jsx(Route, {
                  path: '/admin',
                  element: _jsx('h1', { children: 'Admin Studio' }),
                }),
              }),
            ],
          }),
        }),
      }),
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
      _jsx(AuthProvider, {
        children: _jsx(MemoryRouter, {
          initialEntries: ['/admin'],
          children: _jsxs(Routes, {
            children: [
              _jsx(Route, { path: '/', element: _jsx('h1', { children: 'Home Events' }) }),
              _jsx(Route, {
                element: _jsx(AdminRoute, {}),
                children: _jsx(Route, {
                  path: '/admin',
                  element: _jsx('h1', { children: 'Admin Studio' }),
                }),
              }),
            ],
          }),
        }),
      }),
    );
    await waitFor(() => {
      expect(screen.getByText('Admin Studio')).toBeInTheDocument();
    });
  });
});
