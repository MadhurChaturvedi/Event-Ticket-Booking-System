import { AlertTriangle } from 'lucide-react';
import { EventItem } from '../../types/api';

interface DeleteEventDialogProps {
  event: EventItem | null;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteEventDialog({
  event,
  isPending,
  onCancel,
  onConfirm,
}: DeleteEventDialogProps) {
  if (!event) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPending) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-event-title"
        className="w-full max-w-md rounded-lg bg-surface-canvas p-6 shadow-modal"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger-tint text-danger">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="delete-event-title" className="text-lg font-semibold text-ink">
              Delete {event.name}?
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Events with confirmed bookings cannot be deleted.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            disabled={isPending}
            onClick={onCancel}
            className="h-10 rounded-sm border border-hairline px-4 text-sm font-medium text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={onConfirm}
            className="h-10 rounded-sm bg-danger px-5 text-sm font-semibold text-white hover:bg-danger-hover disabled:opacity-50"
          >
            {isPending ? 'Deleting...' : 'Delete event'}
          </button>
        </div>
      </div>
    </div>
  );
}
