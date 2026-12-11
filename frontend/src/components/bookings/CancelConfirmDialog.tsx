import { AlertTriangle } from 'lucide-react';
import { BookingItem } from '../../types/api';

interface CancelConfirmDialogProps {
  booking: BookingItem | null;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function CancelConfirmDialog({
  booking,
  isPending,
  onCancel,
  onConfirm,
}: CancelConfirmDialogProps) {
  if (!booking) return null;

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
        aria-labelledby="cancel-dialog-title"
        aria-describedby="cancel-dialog-desc"
        className="w-full max-w-md rounded-lg bg-surface-canvas p-6 shadow-modal"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger-tint text-danger">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="cancel-dialog-title" className="text-lg font-semibold text-ink">
              Cancel this booking?
            </h2>
            <p id="cancel-dialog-desc" className="mt-1 text-sm text-ink-muted">
              You are about to release <strong>{booking.tickets}</strong> ticket(s) for{' '}
              <strong>{booking.event.name}</strong>. This action cannot be undone.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={isPending}
            onClick={onCancel}
            className="h-10 rounded-sm border border-hairline px-4 text-sm font-medium text-ink hover:border-ink"
          >
            Keep tickets
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={onConfirm}
            className="h-10 rounded-sm bg-danger px-5 text-sm font-semibold text-white hover:bg-danger-hover disabled:opacity-50"
          >
            {isPending ? 'Cancelling...' : 'Yes, cancel booking'}
          </button>
        </div>
      </div>
    </div>
  );
}
