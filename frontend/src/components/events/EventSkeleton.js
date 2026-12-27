import { jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime';
export function EventSkeletonGrid() {
  return _jsx('div', {
    className: 'grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3',
    'aria-label': 'Loading events',
    role: 'status',
    children: Array.from({ length: 6 }).map((_, idx) =>
      _jsxs(
        'div',
        {
          className:
            'animate-pulse overflow-hidden rounded-md border border-hairline-soft bg-surface-canvas',
          children: [
            _jsx('div', { className: 'h-32 bg-surface-strong' }),
            _jsxs('div', {
              className: 'space-y-3 p-5',
              children: [
                _jsx('div', { className: 'h-4 w-24 rounded bg-surface-strong' }),
                _jsx('div', { className: 'h-5 w-3/4 rounded bg-surface-strong' }),
                _jsx('div', { className: 'h-4 w-1/2 rounded bg-surface-strong' }),
                _jsxs('div', {
                  className: 'mt-4 flex items-center justify-between pt-2',
                  children: [
                    _jsx('div', { className: 'h-5 w-20 rounded bg-surface-strong' }),
                    _jsx('div', { className: 'h-10 w-28 rounded-sm bg-surface-strong' }),
                  ],
                }),
              ],
            }),
          ],
        },
        idx,
      ),
    ),
  });
}
