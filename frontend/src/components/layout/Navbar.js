import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from 'react/jsx-runtime';
import { CalendarDays, LogOut, ShieldCheck, Ticket, User as UserIcon } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from './ToastProvider';
export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const handleLogout = async () => {
    await logout();
    showToast('Signed out');
    navigate('/login');
  };
  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-surface-strong text-ink font-semibold'
        : 'text-ink-muted hover:bg-surface-soft hover:text-ink'
    }`;
  return _jsxs('header', {
    className: 'sticky top-0 z-30 border-b border-hairline bg-surface-canvas',
    children: [
      _jsxs('div', {
        className:
          'mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8',
        children: [
          _jsxs('div', {
            className: 'flex items-center gap-8',
            children: [
              _jsxs(Link, {
                to: '/',
                className: 'inline-flex items-center gap-2.5 text-ink focus-visible:rounded-sm',
                children: [
                  _jsx('span', {
                    className:
                      'flex h-8 w-8 items-center justify-center rounded-md bg-brand text-white',
                    children: _jsx(Ticket, { className: 'h-4 w-4', 'aria-hidden': 'true' }),
                  }),
                  _jsx('span', {
                    className: 'text-lg font-semibold tracking-tight text-ink',
                    children: 'EventBook',
                  }),
                ],
              }),
              isAuthenticated &&
                _jsxs('nav', {
                  'aria-label': 'Main navigation',
                  className: 'hidden items-center gap-1 md:flex',
                  children: [
                    _jsxs(NavLink, {
                      to: '/',
                      end: true,
                      className: navLinkClass,
                      children: [
                        _jsx(CalendarDays, { className: 'h-4 w-4', 'aria-hidden': 'true' }),
                        'Events',
                      ],
                    }),
                    _jsxs(NavLink, {
                      to: '/bookings',
                      className: navLinkClass,
                      children: [
                        _jsx(Ticket, { className: 'h-4 w-4', 'aria-hidden': 'true' }),
                        'My Bookings',
                      ],
                    }),
                    isAdmin &&
                      _jsxs(NavLink, {
                        to: '/admin',
                        className: navLinkClass,
                        children: [
                          _jsx(ShieldCheck, { className: 'h-4 w-4', 'aria-hidden': 'true' }),
                          'Admin',
                        ],
                      }),
                  ],
                }),
            ],
          }),
          _jsx('div', {
            className: 'flex items-center gap-3',
            children:
              isAuthenticated && user
                ? _jsxs(_Fragment, {
                    children: [
                      _jsxs('div', {
                        className:
                          'hidden items-center gap-2 rounded-md border border-hairline bg-surface-soft px-3 py-1.5 sm:flex',
                        children: [
                          _jsx('span', {
                            className:
                              'flex h-5 w-5 items-center justify-center rounded bg-brand text-[11px] font-semibold text-white',
                            children: user.name.charAt(0).toUpperCase(),
                          }),
                          _jsx('span', {
                            className: 'text-sm font-medium text-ink',
                            children: user.name,
                          }),
                          isAdmin &&
                            _jsx('span', {
                              className:
                                'rounded bg-accent-tint px-1.5 py-0.5 text-[11px] font-semibold text-accent',
                              children: 'Admin',
                            }),
                        ],
                      }),
                      _jsxs('button', {
                        type: 'button',
                        onClick: handleLogout,
                        className:
                          'inline-flex items-center gap-1.5 rounded-md border border-hairline bg-surface-canvas px-3 py-1.5 text-sm font-medium text-ink transition hover:bg-surface-soft',
                        children: [
                          _jsx(LogOut, { className: 'h-4 w-4', 'aria-hidden': 'true' }),
                          _jsx('span', { children: 'Sign out' }),
                        ],
                      }),
                    ],
                  })
                : _jsxs('div', {
                    className: 'flex items-center gap-2',
                    children: [
                      _jsx(Link, {
                        to: '/login',
                        className:
                          'rounded-md px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-soft',
                        children: 'Log in',
                      }),
                      _jsxs(Link, {
                        to: '/register',
                        className:
                          'inline-flex items-center gap-1.5 rounded-md bg-brand px-3.5 py-2 text-sm font-medium text-white transition hover:bg-brand-active',
                        children: [
                          _jsx(UserIcon, { className: 'h-4 w-4', 'aria-hidden': 'true' }),
                          'Sign up',
                        ],
                      }),
                    ],
                  }),
          }),
        ],
      }),
      isAuthenticated &&
        _jsxs('nav', {
          'aria-label': 'Mobile navigation',
          className:
            'flex items-center justify-around border-t border-hairline bg-surface-canvas px-2 py-2 md:hidden',
          children: [
            _jsx(NavLink, { to: '/', end: true, className: navLinkClass, children: 'Events' }),
            _jsx(NavLink, { to: '/bookings', className: navLinkClass, children: 'Bookings' }),
            isAdmin && _jsx(NavLink, { to: '/admin', className: navLinkClass, children: 'Admin' }),
          ],
        }),
    ],
  });
}
