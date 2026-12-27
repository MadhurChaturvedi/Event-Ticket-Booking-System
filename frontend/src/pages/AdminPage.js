import { jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime';
import { Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { extractApiErrorMessage } from '../api/client';
import { AddSeatsModal } from '../components/admin/AddSeatsModal';
import { DeleteEventDialog } from '../components/admin/DeleteEventDialog';
import { EventFormModal } from '../components/admin/EventFormModal';
import { useToast } from '../components/layout/ToastProvider';
import { useDeleteEventMutation, useEventsQuery } from '../hooks/useEvents';
import { formatEventDate, formatPrice } from '../utils/formatters';
export function AdminPage() {
  const { data, isLoading } = useEventsQuery({ page: 1, limit: 50 });
  const deleteMutation = useDeleteEventMutation();
  const { showToast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [seatsTarget, setSeatsTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const openCreate = () => {
    setEditingEvent(null);
    setFormOpen(true);
  };
  const openEdit = (ev) => {
    setEditingEvent(ev);
    setFormOpen(true);
  };
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      showToast(`Deleted ${deleteTarget.name}`);
      setDeleteTarget(null);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Unable to delete event'), 'error');
      setDeleteTarget(null);
    }
  };
  return _jsxs('div', {
    className: 'space-y-6',
    children: [
      _jsxs('div', {
        className: 'flex flex-col justify-between gap-4 sm:flex-row sm:items-center',
        children: [
          _jsxs('div', {
            children: [
              _jsx('h1', {
                className: 'text-2xl font-bold tracking-tight text-ink sm:text-3xl',
                children: 'Admin Studio',
              }),
              _jsx('p', {
                className: 'mt-1 text-sm text-ink-muted',
                children:
                  'Publish upcoming events, adjust ticket pricing, and expand seat allocations.',
              }),
            ],
          }),
          _jsxs('button', {
            type: 'button',
            onClick: openCreate,
            className:
              'inline-flex h-11 items-center gap-2 rounded-sm bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-active',
            children: [_jsx(Plus, { className: 'h-4 w-4', 'aria-hidden': 'true' }), 'Create event'],
          }),
        ],
      }),
      isLoading
        ? _jsx('div', {
            className: 'h-48 animate-pulse rounded-md border border-hairline-soft bg-surface-soft',
          })
        : !data || data.events.length === 0
          ? _jsxs('div', {
              className: 'rounded-md border border-hairline-soft bg-surface-soft p-12 text-center',
              children: [
                _jsx('p', {
                  className: 'text-base font-semibold text-ink',
                  children: 'No upcoming events scheduled',
                }),
                _jsx('p', {
                  className: 'mt-1 text-sm text-ink-muted',
                  children: 'Create your first event to open bookings.',
                }),
              ],
            })
          : _jsx('div', {
              className:
                'overflow-x-auto rounded-md border border-hairline-soft bg-surface-canvas shadow-card',
              children: _jsxs('table', {
                className: 'min-w-full divide-y divide-hairline-soft text-left text-sm',
                children: [
                  _jsx('thead', {
                    className:
                      'bg-surface-soft text-xs font-semibold uppercase tracking-wide text-ink-muted',
                    children: _jsxs('tr', {
                      children: [
                        _jsx('th', { className: 'px-4 py-3.5', children: 'Event' }),
                        _jsx('th', { className: 'px-4 py-3.5', children: 'Category' }),
                        _jsx('th', { className: 'px-4 py-3.5', children: 'Date' }),
                        _jsx('th', { className: 'px-4 py-3.5', children: 'Price' }),
                        _jsx('th', { className: 'px-4 py-3.5', children: 'Seats' }),
                        _jsx('th', { className: 'px-4 py-3.5 text-right', children: 'Actions' }),
                      ],
                    }),
                  }),
                  _jsx('tbody', {
                    className: 'divide-y divide-hairline-soft',
                    children: data.events.map((ev) =>
                      _jsxs(
                        'tr',
                        {
                          className: 'hover:bg-surface-soft/50',
                          children: [
                            _jsxs('td', {
                              className: 'px-4 py-4',
                              children: [
                                _jsx('p', {
                                  className: 'font-semibold text-ink',
                                  children: ev.name,
                                }),
                                _jsxs('p', {
                                  className: 'text-xs text-ink-muted',
                                  children: [
                                    _jsx('span', {
                                      className: 'font-mono font-medium',
                                      children: ev.eventCode,
                                    }),
                                    ' \u00B7',
                                    ' ',
                                    ev.venue,
                                  ],
                                }),
                              ],
                            }),
                            _jsx('td', {
                              className: 'px-4 py-4 capitalize text-ink-body',
                              children: ev.category,
                            }),
                            _jsx('td', {
                              className: 'px-4 py-4 text-ink-muted',
                              children: formatEventDate(ev.dateTime),
                            }),
                            _jsx('td', {
                              className: 'px-4 py-4 font-semibold text-ink',
                              children: formatPrice(ev.ticketPrice),
                            }),
                            _jsxs('td', {
                              className: 'px-4 py-4 text-ink',
                              children: [
                                _jsx('span', {
                                  className: 'font-semibold',
                                  children: ev.seatsAvailable,
                                }),
                                ' / ',
                                ev.totalSeats,
                              ],
                            }),
                            _jsx('td', {
                              className: 'px-4 py-4',
                              children: _jsxs('div', {
                                className: 'flex items-center justify-end gap-2',
                                children: [
                                  _jsxs('button', {
                                    type: 'button',
                                    onClick: () => openEdit(ev),
                                    className:
                                      'inline-flex items-center gap-1 rounded-sm border border-hairline px-2.5 py-1.5 text-xs font-medium text-ink hover:border-ink',
                                    children: [
                                      _jsx(Pencil, {
                                        className: 'h-3.5 w-3.5',
                                        'aria-hidden': 'true',
                                      }),
                                      'Edit',
                                    ],
                                  }),
                                  _jsxs('button', {
                                    type: 'button',
                                    onClick: () => setSeatsTarget(ev),
                                    className:
                                      'inline-flex items-center gap-1 rounded-sm border border-hairline px-2.5 py-1.5 text-xs font-medium text-ink hover:border-ink',
                                    children: [
                                      _jsx(PlusCircle, {
                                        className: 'h-3.5 w-3.5',
                                        'aria-hidden': 'true',
                                      }),
                                      'Add seats',
                                    ],
                                  }),
                                  _jsxs('button', {
                                    type: 'button',
                                    onClick: () => setDeleteTarget(ev),
                                    className:
                                      'inline-flex items-center gap-1 rounded-sm border border-danger/30 px-2.5 py-1.5 text-xs font-medium text-danger hover:bg-danger-tint',
                                    children: [
                                      _jsx(Trash2, {
                                        className: 'h-3.5 w-3.5',
                                        'aria-hidden': 'true',
                                      }),
                                      'Delete',
                                    ],
                                  }),
                                ],
                              }),
                            }),
                          ],
                        },
                        ev.id,
                      ),
                    ),
                  }),
                ],
              }),
            }),
      _jsx(EventFormModal, {
        isOpen: formOpen,
        editingEvent: editingEvent,
        onClose: () => setFormOpen(false),
      }),
      _jsx(AddSeatsModal, { event: seatsTarget, onClose: () => setSeatsTarget(null) }),
      _jsx(DeleteEventDialog, {
        event: deleteTarget,
        isPending: deleteMutation.isPending,
        onCancel: () => setDeleteTarget(null),
        onConfirm: handleConfirmDelete,
      }),
    ],
  });
}
