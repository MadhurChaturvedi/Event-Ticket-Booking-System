import { Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { extractApiErrorMessage } from '../api/client';
import { AddSeatsModal } from '../components/admin/AddSeatsModal';
import { DeleteEventDialog } from '../components/admin/DeleteEventDialog';
import { EventFormModal } from '../components/admin/EventFormModal';
import { useToast } from '../components/layout/ToastProvider';
import { useDeleteEventMutation, useEventsQuery } from '../hooks/useEvents';
import { EventItem } from '../types/api';
import { formatEventDate, formatPrice } from '../utils/formatters';

export function AdminPage() {
  const { data, isLoading } = useEventsQuery({ page: 1, limit: 50 });
  const deleteMutation = useDeleteEventMutation();
  const { showToast } = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatsTarget, setSeatsTarget] = useState<EventItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);

  const openCreate = () => {
    setEditingEvent(null);
    setFormOpen(true);
  };

  const openEdit = (ev: EventItem) => {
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Admin Studio</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Publish upcoming events, adjust ticket pricing, and expand seat allocations.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-11 items-center gap-2 rounded-sm bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-active"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create event
        </button>
      </div>

      {isLoading ? (
        <div className="h-48 animate-pulse rounded-md border border-hairline-soft bg-surface-soft" />
      ) : !data || data.events.length === 0 ? (
        <div className="rounded-md border border-hairline-soft bg-surface-soft p-12 text-center">
          <p className="text-base font-semibold text-ink">No upcoming events scheduled</p>
          <p className="mt-1 text-sm text-ink-muted">Create your first event to open bookings.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-hairline-soft bg-surface-canvas shadow-card">
          <table className="min-w-full divide-y divide-hairline-soft text-left text-sm">
            <thead className="bg-surface-soft text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-3.5">Event</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Date</th>
                <th className="px-4 py-3.5">Price</th>
                <th className="px-4 py-3.5">Seats</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline-soft">
              {data.events.map((ev) => (
                <tr key={ev.id} className="hover:bg-surface-soft/50">
                  <td className="px-4 py-4">
                    <p className="font-semibold text-ink">{ev.name}</p>
                    <p className="text-xs text-ink-muted">
                      <span className="font-mono font-medium">{ev.eventCode}</span> &middot;{' '}
                      {ev.venue}
                    </p>
                  </td>
                  <td className="px-4 py-4 capitalize text-ink-body">{ev.category}</td>
                  <td className="px-4 py-4 text-ink-muted">{formatEventDate(ev.dateTime)}</td>
                  <td className="px-4 py-4 font-semibold text-ink">
                    {formatPrice(ev.ticketPrice)}
                  </td>
                  <td className="px-4 py-4 text-ink">
                    <span className="font-semibold">{ev.seatsAvailable}</span> / {ev.totalSeats}
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(ev)}
                        className="inline-flex items-center gap-1 rounded-sm border border-hairline px-2.5 py-1.5 text-xs font-medium text-ink hover:border-ink"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setSeatsTarget(ev)}
                        className="inline-flex items-center gap-1 rounded-sm border border-hairline px-2.5 py-1.5 text-xs font-medium text-ink hover:border-ink"
                      >
                        <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Add seats
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ev)}
                        className="inline-flex items-center gap-1 rounded-sm border border-danger/30 px-2.5 py-1.5 text-xs font-medium text-danger hover:bg-danger-tint"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EventFormModal
        isOpen={formOpen}
        editingEvent={editingEvent}
        onClose={() => setFormOpen(false)}
      />
      <AddSeatsModal event={seatsTarget} onClose={() => setSeatsTarget(null)} />
      <DeleteEventDialog
        event={deleteTarget}
        isPending={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
