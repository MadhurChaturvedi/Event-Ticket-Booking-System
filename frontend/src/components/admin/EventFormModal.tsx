import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { extractApiErrorMessage } from '../../api/client';
import { useCreateEventMutation, useUpdateEventMutation } from '../../hooks/useEvents';
import { eventFormSchema, EventFormValues } from '../../schemas/forms';
import { EventItem } from '../../types/api';
import { useToast } from '../layout/ToastProvider';

interface EventFormModalProps {
  isOpen: boolean;
  editingEvent: EventItem | null;
  onClose: () => void;
}

function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function EventFormModal({ isOpen, editingEvent, onClose }: EventFormModalProps) {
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
  } = useForm<EventFormValues>({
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

  const onSubmit = async (values: EventFormValues) => {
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
        aria-labelledby="event-form-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg bg-surface-canvas p-6 shadow-modal"
      >
        <div className="flex items-center justify-between border-b border-hairline-soft pb-4">
          <h2 id="event-form-title" className="text-xl font-semibold text-ink">
            {isEditing ? 'Edit event' : 'Create new event'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event form"
            className="rounded-full p-2 text-ink-muted hover:bg-surface-strong hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
          {errors.root?.message && (
            <div
              role="alert"
              className="rounded-sm border border-danger/30 bg-danger-tint px-3.5 py-2.5 text-sm text-danger"
            >
              {errors.root.message}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ev-code" className="mb-1 block text-xs font-semibold text-ink">
                Event code
              </label>
              <input
                id="ev-code"
                type="text"
                {...register('eventCode')}
                placeholder="ROCK-2026"
                className="w-full rounded-sm border border-hairline px-3 py-2.5 text-sm uppercase text-ink"
              />
              {errors.eventCode && (
                <p className="mt-1 text-xs text-danger">{errors.eventCode.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="ev-category" className="mb-1 block text-xs font-semibold text-ink">
                Category
              </label>
              <select
                id="ev-category"
                {...register('category')}
                className="w-full rounded-sm border border-hairline bg-surface-canvas px-3 py-2.5 text-sm text-ink"
              >
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ev-name" className="mb-1 block text-xs font-semibold text-ink">
              Event name
            </label>
            <input
              id="ev-name"
              type="text"
              {...register('name')}
              placeholder="Coldplay Music of the Spheres"
              className="w-full rounded-sm border border-hairline px-3 py-2.5 text-sm text-ink"
            />
            {errors.name && <p className="mt-1 text-xs text-danger">{errors.name.message}</p>}
          </div>

          <div>
            <label htmlFor="ev-venue" className="mb-1 block text-xs font-semibold text-ink">
              Venue
            </label>
            <input
              id="ev-venue"
              type="text"
              {...register('venue')}
              placeholder="DY Patil Stadium, Mumbai"
              className="w-full rounded-sm border border-hairline px-3 py-2.5 text-sm text-ink"
            />
            {errors.venue && <p className="mt-1 text-xs text-danger">{errors.venue.message}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label htmlFor="ev-price" className="mb-1 block text-xs font-semibold text-ink">
                Price (INR)
              </label>
              <input
                id="ev-price"
                type="number"
                step="0.01"
                min="0"
                {...register('ticketPrice')}
                className="w-full rounded-sm border border-hairline px-3 py-2.5 text-sm text-ink"
              />
              {errors.ticketPrice && (
                <p className="mt-1 text-xs text-danger">{errors.ticketPrice.message}</p>
              )}
            </div>

            {!isEditing && (
              <div className="sm:col-span-1">
                <label htmlFor="ev-seats" className="mb-1 block text-xs font-semibold text-ink">
                  Total seats
                </label>
                <input
                  id="ev-seats"
                  type="number"
                  min="1"
                  {...register('totalSeats')}
                  className="w-full rounded-sm border border-hairline px-3 py-2.5 text-sm text-ink"
                />
                {errors.totalSeats && (
                  <p className="mt-1 text-xs text-danger">{errors.totalSeats.message}</p>
                )}
              </div>
            )}

            <div className={isEditing ? 'sm:col-span-2' : 'sm:col-span-1'}>
              <label htmlFor="ev-date" className="mb-1 block text-xs font-semibold text-ink">
                Date & time
              </label>
              <input
                id="ev-date"
                type="datetime-local"
                {...register('dateTime')}
                className="w-full rounded-sm border border-hairline px-3 py-2.5 text-sm text-ink"
              />
              {errors.dateTime && (
                <p className="mt-1 text-xs text-danger">{errors.dateTime.message}</p>
              )}
            </div>
          </div>

          {isEditing && (
            <p className="text-xs text-ink-muted">
              Note: Seat capacity can only be expanded using the <strong>Add seats</strong> action.
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-sm border border-hairline px-4 text-sm font-medium text-ink hover:border-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-10 rounded-sm bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-active disabled:bg-brand-disabled"
            >
              {isSubmitting ? 'Saving...' : isEditing ? 'Save changes' : 'Create event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
