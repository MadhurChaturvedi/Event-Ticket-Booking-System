import { jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './AuthContext';
export function AdminRoute() {
  const { isAuthenticated, isAdmin, isInitializing } = useAuth();
  if (isInitializing) {
    return _jsxs('div', {
      className: 'flex min-h-[50vh] items-center justify-center',
      role: 'status',
      'aria-live': 'polite',
      children: [
        _jsx('div', {
          className: 'h-8 w-8 animate-spin rounded-full border-2 border-hairline border-t-brand',
        }),
        _jsx('span', { className: 'sr-only', children: 'Verifying access...' }),
      ],
    });
  }
  if (!isAuthenticated) {
    return _jsx(Navigate, { to: '/login', replace: true });
  }
  if (!isAdmin) {
    return _jsx(Navigate, { to: '/', replace: true });
  }
  return _jsx(Outlet, {});
}
