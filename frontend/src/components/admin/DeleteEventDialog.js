import { jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime';
import { AlertTriangle } from 'lucide-react';
export function DeleteEventDialog({ event, isPending, onCancel, onConfirm }) {
  if (!event) return null;
  return _jsx('div', {
    className: 'fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4',
    onClick: (e) => {
      if (e.target === e.currentTarget && !isPending) onCancel();
    },
    children: _jsxs('div', {
      role: 'alertdialog',
      'aria-modal': 'true',
      'aria-labelledby': 'delete-event-title',
      className: 'w-full max-w-md rounded-lg bg-surface-canvas p-6 shadow-modal',
      children: [
        _jsxs('div', {
          className: 'flex items-start gap-3',
          children: [
            _jsx('span', {
              className:
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger-tint text-danger',
              children: _jsx(AlertTriangle, { className: 'h-5 w-5', 'aria-hidden': 'true' }),
            }),
            _jsxs('div', {
              children: [
                _jsxs('h2', {
                  id: 'delete-event-title',
                  className: 'text-lg font-semibold text-ink',
                  children: ['Delete ', event.name, '?'],
                }),
                _jsx('p', {
                  className: 'mt-1 text-sm text-ink-muted',
                  children: 'Events with confirmed bookings cannot be deleted.',
                }),
              ],
            }),
          ],
        }),
        _jsxs('div', {
          className: 'mt-6 flex justify-end gap-3',
          children: [
            _jsx('button', {
              type: 'button',
              disabled: isPending,
              onClick: onCancel,
              className: 'h-10 rounded-sm border border-hairline px-4 text-sm font-medium text-ink',
              children: 'Cancel',
            }),
            _jsx('button', {
              type: 'button',
              disabled: isPending,
              onClick: onConfirm,
              className:
                'h-10 rounded-sm bg-danger px-5 text-sm font-semibold text-white hover:bg-danger-hover disabled:opacity-50',
              children: isPending ? 'Deleting...' : 'Delete event',
            }),
          ],
        }),
      ],
    }),
  });
}
