import mongoose from 'mongoose';
import { ConflictError, NotFoundError, UnprocessableError } from '../errors/AppError';
import { isDuplicateKeyError } from '../infra/mongoErrors';
import { BookingDocument, BookingModel } from '../models/Booking';
import { EventDocument, EventModel } from '../models/Event';
import { MAX_TICKETS_PER_USER_PER_EVENT } from '../schemas/bookingSchemas';
import {
  BookTicketsParams,
  BookingWithEventEntity,
  CancelBookingParams,
  IBookingRepository,
} from './interfaces/IBookingRepository';
import { EventEntity } from './interfaces/IEventRepository';
import { toEventEntity } from './MongoEventRepository';

function toBookingWithEvent(
  doc: Omit<BookingDocument, 'event'>,
  event: EventEntity,
): BookingWithEventEntity {
  return {
    id: doc._id.toString(),
    userId: doc.user.toString(),
    eventId: event.id,
    tickets: doc.tickets,
    unitPriceMinor: doc.unitPriceMinor,
    totalPriceMinor: doc.totalPriceMinor,
    bookedAt: doc.bookedAt,
    status: doc.status,
    cancelledAt: doc.cancelledAt,
    idempotencyKey: doc.idempotencyKey,
    event,
  };
}

/**
 * Mongoose-backed transactional repository for concurrency-safe ticket booking, cancellation, and seat additions.
 */
export class MongoBookingRepository implements IBookingRepository {
  async bookTicketsTransactional(params: BookTicketsParams): Promise<BookingWithEventEntity> {
    if (!mongoose.Types.ObjectId.isValid(params.eventId)) {
      throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
    }

    const session = await mongoose.startSession();
    try {
      let result: BookingWithEventEntity | undefined;

      await session.withTransaction(async () => {
        const updatedEvent = await EventModel.findOneAndUpdate(
          {
            _id: params.eventId,
            dateTime: { $gt: params.now },
            seatsAvailable: { $gte: params.tickets },
          },
          { $inc: { seatsAvailable: -params.tickets } },
          { new: true, session },
        ).exec();

        if (!updatedEvent) {
          const current = await EventModel.findById(params.eventId).session(session).exec();
          if (!current) {
            throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
          }
          if (current.dateTime.getTime() <= params.now.getTime()) {
            throw new UnprocessableError(
              'EVENT_STARTED',
              'Cannot book tickets for an event that has already started',
            );
          }
          if (current.seatsAvailable === 0) {
            throw new ConflictError('SOLD_OUT', 'Event is sold out');
          }
          throw new ConflictError(
            'INSUFFICIENT_SEATS',
            `Only ${current.seatsAvailable} seat(s) remaining`,
          );
        }

        const existingAgg = await BookingModel.aggregate<{ total: number }>([
          {
            $match: {
              user: new mongoose.Types.ObjectId(params.userId),
              event: updatedEvent._id,
              status: 'confirmed',
            },
          },
          { $group: { _id: null, total: { $sum: '$tickets' } } },
        ])
          .session(session)
          .exec();

        const alreadyBooked = existingAgg[0]?.total ?? 0;
        if (alreadyBooked + params.tickets > MAX_TICKETS_PER_USER_PER_EVENT) {
          throw new ConflictError(
            'TICKET_LIMIT_EXCEEDED',
            `You can book at most ${MAX_TICKETS_PER_USER_PER_EVENT} tickets per event (${alreadyBooked} already booked)`,
          );
        }

        const unitPriceMinor = updatedEvent.ticketPriceMinor;
        const totalPriceMinor = unitPriceMinor * params.tickets;

        const [created] = await BookingModel.create(
          [
            {
              user: new mongoose.Types.ObjectId(params.userId),
              event: updatedEvent._id,
              tickets: params.tickets,
              unitPriceMinor,
              totalPriceMinor,
              bookedAt: params.now,
              status: 'confirmed',
              cancelledAt: null,
              idempotencyKey: params.idempotencyKey ?? null,
            },
          ],
          { session },
        );

        result = toBookingWithEvent(created, toEventEntity(updatedEvent));
      });

      return result!;
    } catch (err) {
      if (params.idempotencyKey && isDuplicateKeyError(err)) {
        const existing = await BookingModel.findOne({
          user: new mongoose.Types.ObjectId(params.userId),
          idempotencyKey: params.idempotencyKey,
        })
          .populate<{ event: EventDocument }>('event')
          .exec();

        if (existing && existing.event) {
          return toBookingWithEvent(existing, toEventEntity(existing.event));
        }
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }

  async cancelBookingTransactional(params: CancelBookingParams): Promise<BookingWithEventEntity> {
    if (!mongoose.Types.ObjectId.isValid(params.bookingId)) {
      throw new NotFoundError('BOOKING_NOT_FOUND', 'Booking not found');
    }

    const session = await mongoose.startSession();
    try {
      let result: BookingWithEventEntity | undefined;

      await session.withTransaction(async () => {
        const cancelled = await BookingModel.findOneAndUpdate(
          {
            _id: new mongoose.Types.ObjectId(params.bookingId),
            user: new mongoose.Types.ObjectId(params.userId),
            status: 'confirmed',
          },
          {
            $set: {
              status: 'cancelled',
              cancelledAt: params.now,
            },
          },
          { new: true, session },
        ).exec();

        if (!cancelled) {
          const existing = await BookingModel.findOne({
            _id: new mongoose.Types.ObjectId(params.bookingId),
            user: new mongoose.Types.ObjectId(params.userId),
          })
            .session(session)
            .exec();

          if (!existing) {
            throw new NotFoundError('BOOKING_NOT_FOUND', 'Booking not found');
          }
          throw new ConflictError('ALREADY_CANCELLED', 'Booking has already been cancelled');
        }

        const eventDoc = await EventModel.findById(cancelled.event).session(session).exec();
        if (!eventDoc) {
          throw new NotFoundError('EVENT_NOT_FOUND', 'Associated event not found');
        }
        if (eventDoc.dateTime.getTime() <= params.now.getTime()) {
          throw new UnprocessableError(
            'EVENT_STARTED',
            'Cannot cancel booking after the event has started',
          );
        }

        const restoredEvent = await EventModel.findByIdAndUpdate(
          cancelled.event,
          { $inc: { seatsAvailable: cancelled.tickets } },
          { new: true, session },
        ).exec();

        result = toBookingWithEvent(cancelled, toEventEntity(restoredEvent ?? eventDoc));
      });

      return result!;
    } finally {
      await session.endSession();
    }
  }

  async addSeatsToEvent(eventId: string, seats: number): Promise<EventEntity | null> {
    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return null;
    }
    const updated = await EventModel.findByIdAndUpdate(
      eventId,
      { $inc: { totalSeats: seats, seatsAvailable: seats } },
      { new: true, runValidators: true },
    ).exec();

    return updated ? toEventEntity(updated) : null;
  }

  async findUserBookings(userId: string): Promise<BookingWithEventEntity[]> {
    const docs = await BookingModel.find({
      user: new mongoose.Types.ObjectId(userId),
    })
      .sort({ bookedAt: -1 })
      .populate<{ event: EventDocument }>('event')
      .exec();

    return docs
      .filter((doc) => Boolean(doc.event))
      .map((doc) => toBookingWithEvent(doc, toEventEntity(doc.event)));
  }

  async hasConfirmedBookingsForEvent(eventId: string): Promise<boolean> {
    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return false;
    }
    const count = await BookingModel.countDocuments({
      event: new mongoose.Types.ObjectId(eventId),
      status: 'confirmed',
    }).exec();
    return count > 0;
  }
}
