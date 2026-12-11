import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { extractApiErrorMessage } from '../../api/client';
import { useAddSeatsMutation } from '../../hooks/useEvents';
import { addSeatsFormSchema, AddSeatsFormValues } from '../../schemas/forms';
import { EventItem } from '../../types/api';
import { useToast } from '../layout/ToastProvider';

interface AddSeatsModalProps {
  event: EventItem | null;
  onClose: () => void;
}

export function AddSeatsModal({ event, onClose }: AddSeatsModalProps) {
  const addSeatsMutation = useAddSeatsMutation();
  const { showToast } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AddSeatsFormValues>({
    resolver: zodResolver(addSeatsFormSchema),
    defaultValues: { seats: 25 },
  });

  useEffect(() => {
    if (event) reset({ seats: 25 });
  }, [event, reset]);

  if (!event) return null;

  const onSubmit = async (values: AddSeatsFormValues) => {
    try {
      const updated = await addSeatsMutation.mutateAsync({ id: event.id, seats: values.seats });
      showToast(`Added ${values.seats} seats (${updated.seatsAvailable} now available)`);
      onClose();
    } catch (err) {
      setError('root', { message: extractApiErrorMessage(err, 'Could not add seats') });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-seats-title"
        className="w-full max-w-sm rounded-lg bg-surface-canvas p-6 shadow-modal"
      >
        <div className="flex items-center justify-between border-b border-hairline-soft pb-3">
          <h2 id="add-seats-title" className="text-lg font-semibold text-ink">
            Add seats to {event.eventCode}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add seats dialog"
            className="rounded-full p-1.5 text-ink-muted hover:bg-surface-strong"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-4 space-y-4">
          {errors.root?.message && (
            <p role="alert" className="text-sm text-danger">
              {errors.root.message}
            </p>
          )}

          <div>
            <label htmlFor="add-seats-input" className="mb-1 block text-xs font-semibold text-ink">
              Additional seats
            </label>
            <input
              id="add-seats-input"
              type="number"
              min="1"
              {...register('seats')}
              className="w-full rounded-sm border border-hairline px-3 py-2.5 text-sm text-ink"
            />
            {errors.seats && <p className="mt-1 text-xs text-danger">{errors.seats.message}</p>}
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-sm border border-hairline px-4 text-sm font-medium text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-10 rounded-sm bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-active disabled:bg-brand-disabled"
            >
              {isSubmitting ? 'Adding...' : 'Add seats'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
