import { jsxs as _jsxs, jsx as _jsx } from 'react/jsx-runtime';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { extractApiErrorMessage } from '../../api/client';
import { useAddSeatsMutation } from '../../hooks/useEvents';
import { addSeatsFormSchema } from '../../schemas/forms';
import { useToast } from '../layout/ToastProvider';
export function AddSeatsModal({ event, onClose }) {
  const addSeatsMutation = useAddSeatsMutation();
  const { showToast } = useToast();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(addSeatsFormSchema),
    defaultValues: { seats: 25 },
  });
  useEffect(() => {
    if (event) reset({ seats: 25 });
  }, [event, reset]);
  if (!event) return null;
  const onSubmit = async (values) => {
    try {
      const updated = await addSeatsMutation.mutateAsync({ id: event.id, seats: values.seats });
      showToast(`Added ${values.seats} seats (${updated.seatsAvailable} now available)`);
      onClose();
    } catch (err) {
      setError('root', { message: extractApiErrorMessage(err, 'Could not add seats') });
    }
  };
  return _jsx('div', {
    className: 'fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4',
    onClick: (e) => {
      if (e.target === e.currentTarget) onClose();
    },
    children: _jsxs('div', {
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'add-seats-title',
      className: 'w-full max-w-sm rounded-lg bg-surface-canvas p-6 shadow-modal',
      children: [
        _jsxs('div', {
          className: 'flex items-center justify-between border-b border-hairline-soft pb-3',
          children: [
            _jsxs('h2', {
              id: 'add-seats-title',
              className: 'text-lg font-semibold text-ink',
              children: ['Add seats to ', event.eventCode],
            }),
            _jsx('button', {
              type: 'button',
              onClick: onClose,
              'aria-label': 'Close add seats dialog',
              className: 'rounded-full p-1.5 text-ink-muted hover:bg-surface-strong',
              children: _jsx(X, { className: 'h-4 w-4' }),
            }),
          ],
        }),
        _jsxs('form', {
          onSubmit: handleSubmit(onSubmit),
          noValidate: true,
          className: 'mt-4 space-y-4',
          children: [
            errors.root?.message &&
              _jsx('p', {
                role: 'alert',
                className: 'text-sm text-danger',
                children: errors.root.message,
              }),
            _jsxs('div', {
              children: [
                _jsx('label', {
                  htmlFor: 'add-seats-input',
                  className: 'mb-1 block text-xs font-semibold text-ink',
                  children: 'Additional seats',
                }),
                _jsx('input', {
                  id: 'add-seats-input',
                  type: 'number',
                  min: '1',
                  ...register('seats'),
                  className:
                    'w-full rounded-sm border border-hairline px-3 py-2.5 text-sm text-ink',
                }),
                errors.seats &&
                  _jsx('p', {
                    className: 'mt-1 text-xs text-danger',
                    children: errors.seats.message,
                  }),
              ],
            }),
            _jsxs('div', {
              className: 'flex justify-end gap-3',
              children: [
                _jsx('button', {
                  type: 'button',
                  onClick: onClose,
                  className:
                    'h-10 rounded-sm border border-hairline px-4 text-sm font-medium text-ink',
                  children: 'Cancel',
                }),
                _jsx('button', {
                  type: 'submit',
                  disabled: isSubmitting,
                  className:
                    'h-10 rounded-sm bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-active disabled:bg-brand-disabled',
                  children: isSubmitting ? 'Adding...' : 'Add seats',
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  });
}
