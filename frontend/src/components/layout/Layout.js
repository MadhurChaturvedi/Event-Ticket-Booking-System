import { jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
export function Layout() {
  return _jsxs('div', {
    className: 'flex min-h-screen flex-col bg-surface-soft text-ink',
    children: [
      _jsx(Navbar, {}),
      _jsx('main', {
        className: 'mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8',
        children: _jsx(Outlet, {}),
      }),
      _jsx('footer', {
        className:
          'border-t border-hairline bg-surface-canvas py-5 text-center text-xs text-ink-muted',
        children: _jsx('div', {
          className: 'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8',
          children: 'EventBook \u00B7 Transactional Seat Reservation System',
        }),
      }),
    ],
  });
}
