import { jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
export function ProtectedRoute() {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();
  if (isInitializing) {
    return _jsxs('div', {
      className: 'flex min-h-[50vh] items-center justify-center',
      role: 'status',
      'aria-live': 'polite',
      children: [
        _jsx('div', {
          className: 'h-8 w-8 animate-spin rounded-full border-2 border-hairline border-t-brand',
        }),
        _jsx('span', { className: 'sr-only', children: 'Checking your session...' }),
      ],
    });
  }
  if (!isAuthenticated) {
    return _jsx(Navigate, { to: '/login', state: { from: location }, replace: true });
  }
  return _jsx(Outlet, {});
}
