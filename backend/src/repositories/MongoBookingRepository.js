'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
exports.MongoBookingRepository = void 0;
const mongoose_1 = __importDefault(require('mongoose'));
const AppError_1 = require('../errors/AppError');
const mongoErrors_1 = require('../infra/mongoErrors');
const Booking_1 = require('../models/Booking');
const Event_1 = require('../models/Event');
const bookingSchemas_1 = require('../schemas/bookingSchemas');
const MongoEventRepository_1 = require('./MongoEventRepository');
function toBookingWithEvent(doc, event) {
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
class MongoBookingRepository {
  async bookTicketsTransactional(params) {
    if (!mongoose_1.default.Types.ObjectId.isValid(params.eventId)) {
      throw new AppError_1.NotFoundError('EVENT_NOT_FOUND', 'Event not found');
    }
    const session = await mongoose_1.default.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        const updatedEvent = await Event_1.EventModel.findOneAndUpdate(
          {
            _id: params.eventId,
            dateTime: { $gt: params.now },
            seatsAvailable: { $gte: params.tickets },
          },
          { $inc: { seatsAvailable: -params.tickets } },
          { new: true, session },
        ).exec();
        if (!updatedEvent) {
          const current = await Event_1.EventModel.findById(params.eventId).session(session).exec();
          if (!current) {
            throw new AppError_1.NotFoundError('EVENT_NOT_FOUND', 'Event not found');
          }
          if (current.dateTime.getTime() <= params.now.getTime()) {
            throw new AppError_1.UnprocessableError(
              'EVENT_STARTED',
              'Cannot book tickets for an event that has already started',
            );
          }
          if (current.seatsAvailable === 0) {
            throw new AppError_1.ConflictError('SOLD_OUT', 'Event is sold out');
          }
          throw new AppError_1.ConflictError(
            'INSUFFICIENT_SEATS',
            `Only ${current.seatsAvailable} seat(s) remaining`,
          );
        }
        const existingAgg = await Booking_1.BookingModel.aggregate([
          {
            $match: {
              user: new mongoose_1.default.Types.ObjectId(params.userId),
              event: updatedEvent._id,
              status: 'confirmed',
            },
          },
          { $group: { _id: null, total: { $sum: '$tickets' } } },
        ])
          .session(session)
          .exec();
        const alreadyBooked = existingAgg[0]?.total ?? 0;
        if (alreadyBooked + params.tickets > bookingSchemas_1.MAX_TICKETS_PER_USER_PER_EVENT) {
          throw new AppError_1.ConflictError(
            'TICKET_LIMIT_EXCEEDED',
            `You can book at most ${bookingSchemas_1.MAX_TICKETS_PER_USER_PER_EVENT} tickets per event (${alreadyBooked} already booked)`,
          );
        }
        const unitPriceMinor = updatedEvent.ticketPriceMinor;
        const totalPriceMinor = unitPriceMinor * params.tickets;
        const [created] = await Booking_1.BookingModel.create(
          [
            {
              user: new mongoose_1.default.Types.ObjectId(params.userId),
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
        result = toBookingWithEvent(
          created,
          (0, MongoEventRepository_1.toEventEntity)(updatedEvent),
        );
      });
      return result;
    } catch (err) {
      if (params.idempotencyKey && (0, mongoErrors_1.isDuplicateKeyError)(err)) {
        const existing = await Booking_1.BookingModel.findOne({
          user: new mongoose_1.default.Types.ObjectId(params.userId),
          idempotencyKey: params.idempotencyKey,
        })
          .populate('event')
          .exec();
        if (existing && existing.event) {
          return toBookingWithEvent(
            existing,
            (0, MongoEventRepository_1.toEventEntity)(existing.event),
          );
        }
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }
  async cancelBookingTransactional(params) {
    if (!mongoose_1.default.Types.ObjectId.isValid(params.bookingId)) {
      throw new AppError_1.NotFoundError('BOOKING_NOT_FOUND', 'Booking not found');
    }
    const session = await mongoose_1.default.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        const cancelled = await Booking_1.BookingModel.findOneAndUpdate(
          {
            _id: new mongoose_1.default.Types.ObjectId(params.bookingId),
            user: new mongoose_1.default.Types.ObjectId(params.userId),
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
          const existing = await Booking_1.BookingModel.findOne({
            _id: new mongoose_1.default.Types.ObjectId(params.bookingId),
            user: new mongoose_1.default.Types.ObjectId(params.userId),
          })
            .session(session)
            .exec();
          if (!existing) {
            throw new AppError_1.NotFoundError('BOOKING_NOT_FOUND', 'Booking not found');
          }
          throw new AppError_1.ConflictError(
            'ALREADY_CANCELLED',
            'Booking has already been cancelled',
          );
        }
        const eventDoc = await Event_1.EventModel.findById(cancelled.event).session(session).exec();
        if (!eventDoc) {
          throw new AppError_1.NotFoundError('EVENT_NOT_FOUND', 'Associated event not found');
        }
        if (eventDoc.dateTime.getTime() <= params.now.getTime()) {
          throw new AppError_1.UnprocessableError(
            'EVENT_STARTED',
            'Cannot cancel booking after the event has started',
          );
        }
        const restoredEvent = await Event_1.EventModel.findByIdAndUpdate(
          cancelled.event,
          { $inc: { seatsAvailable: cancelled.tickets } },
          { new: true, session },
        ).exec();
        result = toBookingWithEvent(
          cancelled,
          (0, MongoEventRepository_1.toEventEntity)(restoredEvent ?? eventDoc),
        );
      });
      return result;
    } finally {
      await session.endSession();
    }
  }
  async addSeatsToEvent(eventId, seats) {
    if (!mongoose_1.default.Types.ObjectId.isValid(eventId)) {
      return null;
    }
    const updated = await Event_1.EventModel.findByIdAndUpdate(
      eventId,
      { $inc: { totalSeats: seats, seatsAvailable: seats } },
      { new: true, runValidators: true },
    ).exec();
    return updated ? (0, MongoEventRepository_1.toEventEntity)(updated) : null;
  }
  async findUserBookings(userId) {
    const docs = await Booking_1.BookingModel.find({
      user: new mongoose_1.default.Types.ObjectId(userId),
    })
      .sort({ bookedAt: -1 })
      .populate('event')
      .exec();
    return docs
      .filter((doc) => Boolean(doc.event))
      .map((doc) => toBookingWithEvent(doc, (0, MongoEventRepository_1.toEventEntity)(doc.event)));
  }
  async hasConfirmedBookingsForEvent(eventId) {
    if (!mongoose_1.default.Types.ObjectId.isValid(eventId)) {
      return false;
    }
    const count = await Booking_1.BookingModel.countDocuments({
      event: new mongoose_1.default.Types.ObjectId(eventId),
      status: 'confirmed',
    }).exec();
    return count > 0;
  }
}
exports.MongoBookingRepository = MongoBookingRepository;
