import { jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { extractApiErrorMessage } from '../../api/client';
import { useCreateEventMutation, useUpdateEventMutation } from '../../hooks/useEvents';
import { eventFormSchema } from '../../schemas/forms';
import { useToast } from '../layout/ToastProvider';
function toDatetimeLocalValue(iso) {
  const date = new Date(iso);
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}
export function EventFormModal({ isOpen, editingEvent, onClose }) {
  const createMutation = useCreateEventMutation();
  const updateMutation = useUpdateEventMutation();
  const { showToast } = useToast();
  const isEditing = Boolean(editingEvent);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(eventFormSchema),
  });
  useEffect(() => {
    if (!isOpen) return;
    if (editingEvent) {
      reset({
        eventCode: editingEvent.eventCode,
        name: editingEvent.name,
        venue: editingEvent.venue,
        category: editingEvent.category,
        dateTime: toDatetimeLocalValue(editingEvent.dateTime),
        ticketPrice: editingEvent.ticketPrice,
        totalSeats: editingEvent.totalSeats,
      });
    } else {
      reset({
        eventCode: '',
        name: '',
        venue: '',
        category: 'concert',
        dateTime: '',
        ticketPrice: 499,
        totalSeats: 100,
      });
    }
  }, [isOpen, editingEvent, reset]);
  if (!isOpen) return null;
  const onSubmit = async (values) => {
    const isoDate = new Date(values.dateTime).toISOString();
    try {
      if (editingEvent) {
        await updateMutation.mutateAsync({
          id: editingEvent.id,
          payload: {
            eventCode: values.eventCode.trim().toUpperCase(),
            name: values.name,
            venue: values.venue,
            category: values.category,
            dateTime: isoDate,
            ticketPrice: values.ticketPrice,
          },
        });
        showToast('Event updated');
      } else {
        await createMutation.mutateAsync({
          eventCode: values.eventCode.trim().toUpperCase(),
          name: values.name,
          venue: values.venue,
          category: values.category,
          dateTime: isoDate,
          ticketPrice: values.ticketPrice,
          totalSeats: values.totalSeats,
        });
        showToast('Event created');
      }
      onClose();
    } catch (err) {
      setError('root', { message: extractApiErrorMessage(err, 'Unable to save event') });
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
      'aria-labelledby': 'event-form-title',
      className:
        'max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg bg-surface-canvas p-6 shadow-modal',
      children: [
        _jsxs('div', {
          className: 'flex items-center justify-between border-b border-hairline-soft pb-4',
          children: [
            _jsx('h2', {
              id: 'event-form-title',
              className: 'text-xl font-semibold text-ink',
              children: isEditing ? 'Edit event' : 'Create new event',
            }),
            _jsx('button', {
              type: 'button',
              onClick: onClose,
              'aria-label': 'Close event form',
              className: 'rounded-full p-2 text-ink-muted hover:bg-surface-strong hover:text-ink',
              children: _jsx(X, { className: 'h-5 w-5' }),
            }),
          ],
        }),
        _jsxs('form', {
          onSubmit: handleSubmit(onSubmit),
          noValidate: true,
          className: 'mt-5 space-y-4',
          children: [
            errors.root?.message &&
              _jsx('div', {
                role: 'alert',
                className:
                  'rounded-sm border border-danger/30 bg-danger-tint px-3.5 py-2.5 text-sm text-danger',
                children: errors.root.message,
              }),
            _jsxs('div', {
              className: 'grid grid-cols-1 gap-4 sm:grid-cols-2',
              children: [
                _jsxs('div', {
                  children: [
                    _jsx('label', {
                      htmlFor: 'ev-code',
                      className: 'mb-1 block text-xs font-semibold text-ink',
                      children: 'Event code',
                    }),
                    _jsx('input', {
                      id: 'ev-code',
                      type: 'text',
                      ...register('eventCode'),
                      placeholder: 'ROCK-2026',
                      className:
                        'w-full rounded-sm border border-hairline px-3 py-2.5 text-sm uppercase text-ink',
                    }),
                    errors.eventCode &&
                      _jsx('p', {
                        className: 'mt-1 text-xs text-danger',
                        children: errors.eventCode.message,
                      }),
                  ],
                }),
                _jsxs('div', {
                  children: [
                    _jsx('label', {
                      htmlFor: 'ev-category',
                      className: 'mb-1 block text-xs font-semibold text-ink',
                      children: 'Category',
                    }),
                    _jsxs('select', {
                      id: 'ev-category',
                      ...register('category'),
                      className:
                        'w-full rounded-sm border border-hairline bg-surface-canvas px-3 py-2.5 text-sm text-ink',
                      children: [
                        _jsx('option', { value: 'concert', children: 'Concert' }),
                        _jsx('option', { value: 'conference', children: 'Conference' }),
                        _jsx('option', { value: 'sports', children: 'Sports' }),
                        _jsx('option', { value: 'theatre', children: 'Theatre' }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
            _jsxs('div', {
              children: [
                _jsx('label', {
                  htmlFor: 'ev-name',
                  className: 'mb-1 block text-xs font-semibold text-ink',
                  children: 'Event name',
                }),
                _jsx('input', {
                  id: 'ev-name',
                  type: 'text',
                  ...register('name'),
                  placeholder: 'Coldplay Music of the Spheres',
                  className:
                    'w-full rounded-sm border border-hairline px-3 py-2.5 text-sm text-ink',
                }),
                errors.name &&
                  _jsx('p', {
                    className: 'mt-1 text-xs text-danger',
                    children: errors.name.message,
                  }),
              ],
            }),
            _jsxs('div', {
              children: [
                _jsx('label', {
                  htmlFor: 'ev-venue',
                  className: 'mb-1 block text-xs font-semibold text-ink',
                  children: 'Venue',
                }),
                _jsx('input', {
                  id: 'ev-venue',
                  type: 'text',
                  ...register('venue'),
                  placeholder: 'DY Patil Stadium, Mumbai',
                  className:
                    'w-full rounded-sm border border-hairline px-3 py-2.5 text-sm text-ink',
                }),
                errors.venue &&
                  _jsx('p', {
                    className: 'mt-1 text-xs text-danger',
                    children: errors.venue.message,
                  }),
              ],
            }),
            _jsxs('div', {
              className: 'grid grid-cols-1 gap-4 sm:grid-cols-3',
              children: [
                _jsxs('div', {
                  className: 'sm:col-span-1',
                  children: [
                    _jsx('label', {
                      htmlFor: 'ev-price',
                      className: 'mb-1 block text-xs font-semibold text-ink',
                      children: 'Price (INR)',
                    }),
                    _jsx('input', {
                      id: 'ev-price',
                      type: 'number',
                      step: '0.01',
                      min: '0',
                      ...register('ticketPrice'),
                      className:
                        'w-full rounded-sm border border-hairline px-3 py-2.5 text-sm text-ink',
                    }),
                    errors.ticketPrice &&
                      _jsx('p', {
                        className: 'mt-1 text-xs text-danger',
                        children: errors.ticketPrice.message,
                      }),
                  ],
                }),
                !isEditing &&
                  _jsxs('div', {
                    className: 'sm:col-span-1',
                    children: [
                      _jsx('label', {
                        htmlFor: 'ev-seats',
                        className: 'mb-1 block text-xs font-semibold text-ink',
                        children: 'Total seats',
                      }),
                      _jsx('input', {
                        id: 'ev-seats',
                        type: 'number',
                        min: '1',
                        ...register('totalSeats'),
                        className:
                          'w-full rounded-sm border border-hairline px-3 py-2.5 text-sm text-ink',
                      }),
                      errors.totalSeats &&
                        _jsx('p', {
                          className: 'mt-1 text-xs text-danger',
                          children: errors.totalSeats.message,
                        }),
                    ],
                  }),
                _jsxs('div', {
                  className: isEditing ? 'sm:col-span-2' : 'sm:col-span-1',
                  children: [
                    _jsx('label', {
                      htmlFor: 'ev-date',
                      className: 'mb-1 block text-xs font-semibold text-ink',
                      children: 'Date & time',
                    }),
                    _jsx('input', {
                      id: 'ev-date',
                      type: 'datetime-local',
                      ...register('dateTime'),
                      className:
                        'w-full rounded-sm border border-hairline px-3 py-2.5 text-sm text-ink',
                    }),
                    errors.dateTime &&
                      _jsx('p', {
                        className: 'mt-1 text-xs text-danger',
                        children: errors.dateTime.message,
                      }),
                  ],
                }),
              ],
            }),
            isEditing &&
              _jsxs('p', {
                className: 'text-xs text-ink-muted',
                children: [
                  'Note: Seat capacity can only be expanded using the ',
                  _jsx('strong', { children: 'Add seats' }),
                  ' action.',
                ],
              }),
            _jsxs('div', {
              className: 'flex items-center justify-end gap-3 pt-2',
              children: [
                _jsx('button', {
                  type: 'button',
                  onClick: onClose,
                  className:
                    'h-10 rounded-sm border border-hairline px-4 text-sm font-medium text-ink hover:border-ink',
                  children: 'Cancel',
                }),
                _jsx('button', {
                  type: 'submit',
                  disabled: isSubmitting,
                  className:
                    'h-10 rounded-sm bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-active disabled:bg-brand-disabled',
                  children: isSubmitting
                    ? 'Saving...'
                    : isEditing
                      ? 'Save changes'
                      : 'Create event',
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  });
}
