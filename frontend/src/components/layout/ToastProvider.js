import { jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { createContext, useCallback, useContext, useState } from 'react';
const ToastContext = createContext(undefined);
let nextId = 1;
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const showToast = useCallback(
    (message, variant = 'success') => {
      const id = nextId++;
      setToasts((prev) => [...prev, { id, message, variant }]);
      setTimeout(() => dismiss(id), 4500);
    },
    [dismiss],
  );
  return _jsxs(ToastContext.Provider, {
    value: { showToast },
    children: [
      children,
      _jsx('div', {
        'aria-live': 'polite',
        'aria-atomic': 'true',
        className:
          'pointer-events-none fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0',
        children: toasts.map((toast) =>
          _jsxs(
            'div',
            {
              role: 'status',
              className: `pointer-events-auto flex items-start gap-3 rounded-md border bg-surface-canvas px-4 py-3.5 shadow-modal transition-all ${
                toast.variant === 'error'
                  ? 'border-danger/30 text-danger'
                  : 'border-hairline text-ink'
              }`,
              children: [
                toast.variant === 'error'
                  ? _jsx(AlertCircle, {
                      className: 'mt-0.5 h-5 w-5 shrink-0 text-danger',
                      'aria-hidden': 'true',
                    })
                  : _jsx(CheckCircle2, {
                      className: 'mt-0.5 h-5 w-5 shrink-0 text-emerald-600',
                      'aria-hidden': 'true',
                    }),
                _jsx('p', {
                  className: 'flex-1 text-sm font-medium text-ink',
                  children: toast.message,
                }),
                _jsx('button', {
                  type: 'button',
                  onClick: () => dismiss(toast.id),
                  'aria-label': 'Dismiss notification',
                  className:
                    'rounded-full p-1 text-ink-muted hover:bg-surface-strong hover:text-ink',
                  children: _jsx(X, { className: 'h-4 w-4' }),
                }),
              ],
            },
            toast.id,
          ),
        ),
      }),
    ],
  });
}
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
