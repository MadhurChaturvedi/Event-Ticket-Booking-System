import mongoose from 'mongoose';
import { ConflictError } from '../errors/AppError';
import { isDuplicateKeyError } from '../infra/mongoErrors';
import { escapeRegex } from '../infra/regex';
import { EventDocument, EventModel } from '../models/Event';
import {
  CreateEventData,
  EventEntity,
  IEventRepository,
  PaginatedEventsResult,
  SearchEventsFilter,
  UpdateEventData,
} from './interfaces/IEventRepository';

export function toEventEntity(doc: EventDocument): EventEntity {
  return {
    id: doc._id.toString(),
    eventCode: doc.eventCode,
    name: doc.name,
    venue: doc.venue,
    category: doc.category,
    dateTime: doc.dateTime,
    ticketPriceMinor: doc.ticketPriceMinor,
    totalSeats: doc.totalSeats,
    seatsAvailable: doc.seatsAvailable,
    createdBy: doc.createdBy.toString(),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/**
 * Mongoose-backed repository for event persistence and querying.
 */
export class MongoEventRepository implements IEventRepository {
  async create(data: CreateEventData): Promise<EventEntity> {
    try {
      const created = await EventModel.create({
        eventCode: data.eventCode.trim().toUpperCase(),
        name: data.name,
        venue: data.venue,
        category: data.category,
        dateTime: data.dateTime,
        ticketPriceMinor: data.ticketPriceMinor,
        totalSeats: data.totalSeats,
        seatsAvailable: data.seatsAvailable,
        createdBy: new mongoose.Types.ObjectId(data.createdBy),
      });
      return toEventEntity(created);
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new ConflictError('EVENT_CODE_EXISTS', 'An event with this code already exists');
      }
      throw err;
    }
  }

  async findById(id: string): Promise<EventEntity | null> {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return null;
    }
    const doc = await EventModel.findById(id).exec();
    return doc ? toEventEntity(doc) : null;
  }

  async findUpcoming(page: number, limit: number, now: Date): Promise<PaginatedEventsResult> {
    const filter = { dateTime: { $gt: now } };
    const skip = (page - 1) * limit;

    const [docs, total] = await Promise.all([
      EventModel.find(filter).sort({ dateTime: 1 }).skip(skip).limit(limit).exec(),
      EventModel.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map(toEventEntity),
      total,
    };
  }

  async searchUpcoming(
    filter: SearchEventsFilter,
    page: number,
    limit: number,
    now: Date,
  ): Promise<PaginatedEventsResult> {
    const dateRange: Record<string, Date> = { $gt: now };
    if (filter.dateFrom) {
      dateRange.$gte = filter.dateFrom;
    }
    if (filter.dateTo) {
      dateRange.$lte = filter.dateTo;
    }

    const mongoFilter: Record<string, unknown> = {
      dateTime: dateRange,
    };

    if (filter.name) {
      mongoFilter.name = { $regex: escapeRegex(filter.name), $options: 'i' };
    }
    if (filter.venue) {
      mongoFilter.venue = { $regex: escapeRegex(filter.venue), $options: 'i' };
    }
    if (filter.category) {
      mongoFilter.category = filter.category;
    }
    if (filter.priceMinMinor !== undefined || filter.priceMaxMinor !== undefined) {
      const priceRange: Record<string, number> = {};
      if (filter.priceMinMinor !== undefined) priceRange.$gte = filter.priceMinMinor;
      if (filter.priceMaxMinor !== undefined) priceRange.$lte = filter.priceMaxMinor;
      mongoFilter.ticketPriceMinor = priceRange;
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      EventModel.find(mongoFilter).sort({ dateTime: 1 }).skip(skip).limit(limit).exec(),
      EventModel.countDocuments(mongoFilter).exec(),
    ]);

    return {
      items: docs.map(toEventEntity),
      total,
    };
  }

  async updateById(id: string, data: UpdateEventData): Promise<EventEntity | null> {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return null;
    }

    const updateSet: Record<string, unknown> = {};
    if (data.eventCode !== undefined) updateSet.eventCode = data.eventCode.trim().toUpperCase();
    if (data.name !== undefined) updateSet.name = data.name;
    if (data.venue !== undefined) updateSet.venue = data.venue;
    if (data.category !== undefined) updateSet.category = data.category;
    if (data.dateTime !== undefined) updateSet.dateTime = data.dateTime;
    if (data.ticketPriceMinor !== undefined) updateSet.ticketPriceMinor = data.ticketPriceMinor;

    try {
      const updated = await EventModel.findByIdAndUpdate(
        id,
        { $set: updateSet },
        { new: true, runValidators: true },
      ).exec();
      return updated ? toEventEntity(updated) : null;
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new ConflictError('EVENT_CODE_EXISTS', 'An event with this code already exists');
      }
      throw err;
    }
  }

  async deleteById(id: string): Promise<boolean> {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return false;
    }
    const deleted = await EventModel.findByIdAndDelete(id).exec();
    return deleted !== null;
  }
}
