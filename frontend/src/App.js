import { jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminRoute } from './auth/AdminRoute';
import { AuthProvider } from './auth/AuthContext';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { Layout } from './components/layout/Layout';
import { ToastProvider } from './components/layout/ToastProvider';
import { AdminPage } from './pages/AdminPage';
import { EventsPage } from './pages/EventsPage';
import { LoginPage } from './pages/LoginPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { RegisterPage } from './pages/RegisterPage';
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});
export function AppRoutes() {
  return _jsx(Routes, {
    children: _jsxs(Route, {
      element: _jsx(Layout, {}),
      children: [
        _jsx(Route, { path: '/login', element: _jsx(LoginPage, {}) }),
        _jsx(Route, { path: '/register', element: _jsx(RegisterPage, {}) }),
        _jsxs(Route, {
          element: _jsx(ProtectedRoute, {}),
          children: [
            _jsx(Route, { path: '/', element: _jsx(EventsPage, {}) }),
            _jsx(Route, { path: '/bookings', element: _jsx(MyBookingsPage, {}) }),
          ],
        }),
        _jsx(Route, {
          element: _jsx(AdminRoute, {}),
          children: _jsx(Route, { path: '/admin', element: _jsx(AdminPage, {}) }),
        }),
        _jsx(Route, { path: '*', element: _jsx(Navigate, { to: '/', replace: true }) }),
      ],
    }),
  });
}
export function App() {
  return _jsx(QueryClientProvider, {
    client: queryClient,
    children: _jsx(ToastProvider, {
      children: _jsx(AuthProvider, {
        children: _jsx(BrowserRouter, { children: _jsx(AppRoutes, {}) }),
      }),
    }),
  });
}
