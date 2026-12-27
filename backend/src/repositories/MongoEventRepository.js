'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
exports.MongoEventRepository = void 0;
exports.toEventEntity = toEventEntity;
const mongoose_1 = __importDefault(require('mongoose'));
const AppError_1 = require('../errors/AppError');
const mongoErrors_1 = require('../infra/mongoErrors');
const regex_1 = require('../infra/regex');
const Event_1 = require('../models/Event');
function toEventEntity(doc) {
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
class MongoEventRepository {
  async create(data) {
    try {
      const created = await Event_1.EventModel.create({
        eventCode: data.eventCode.trim().toUpperCase(),
        name: data.name,
        venue: data.venue,
        category: data.category,
        dateTime: data.dateTime,
        ticketPriceMinor: data.ticketPriceMinor,
        totalSeats: data.totalSeats,
        seatsAvailable: data.seatsAvailable,
        createdBy: new mongoose_1.default.Types.ObjectId(data.createdBy),
      });
      return toEventEntity(created);
    } catch (err) {
      if ((0, mongoErrors_1.isDuplicateKeyError)(err)) {
        throw new AppError_1.ConflictError(
          'EVENT_CODE_EXISTS',
          'An event with this code already exists',
        );
      }
      throw err;
    }
  }
  async findById(id) {
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
      return null;
    }
    const doc = await Event_1.EventModel.findById(id).exec();
    return doc ? toEventEntity(doc) : null;
  }
  async findUpcoming(page, limit, now) {
    const filter = { dateTime: { $gt: now } };
    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      Event_1.EventModel.find(filter).sort({ dateTime: 1 }).skip(skip).limit(limit).exec(),
      Event_1.EventModel.countDocuments(filter).exec(),
    ]);
    return {
      items: docs.map(toEventEntity),
      total,
    };
  }
  async searchUpcoming(filter, page, limit, now) {
    const dateRange = { $gt: now };
    if (filter.dateFrom) {
      dateRange.$gte = filter.dateFrom;
    }
    if (filter.dateTo) {
      dateRange.$lte = filter.dateTo;
    }
    const mongoFilter = {
      dateTime: dateRange,
    };
    if (filter.name) {
      mongoFilter.name = { $regex: (0, regex_1.escapeRegex)(filter.name), $options: 'i' };
    }
    if (filter.venue) {
      mongoFilter.venue = { $regex: (0, regex_1.escapeRegex)(filter.venue), $options: 'i' };
    }
    if (filter.category) {
      mongoFilter.category = filter.category;
    }
    if (filter.priceMinMinor !== undefined || filter.priceMaxMinor !== undefined) {
      const priceRange = {};
      if (filter.priceMinMinor !== undefined) priceRange.$gte = filter.priceMinMinor;
      if (filter.priceMaxMinor !== undefined) priceRange.$lte = filter.priceMaxMinor;
      mongoFilter.ticketPriceMinor = priceRange;
    }
    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      Event_1.EventModel.find(mongoFilter).sort({ dateTime: 1 }).skip(skip).limit(limit).exec(),
      Event_1.EventModel.countDocuments(mongoFilter).exec(),
    ]);
    return {
      items: docs.map(toEventEntity),
      total,
    };
  }
  async updateById(id, data) {
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
      return null;
    }
    const updateSet = {};
    if (data.eventCode !== undefined) updateSet.eventCode = data.eventCode.trim().toUpperCase();
    if (data.name !== undefined) updateSet.name = data.name;
    if (data.venue !== undefined) updateSet.venue = data.venue;
    if (data.category !== undefined) updateSet.category = data.category;
    if (data.dateTime !== undefined) updateSet.dateTime = data.dateTime;
    if (data.ticketPriceMinor !== undefined) updateSet.ticketPriceMinor = data.ticketPriceMinor;
    try {
      const updated = await Event_1.EventModel.findByIdAndUpdate(
        id,
        { $set: updateSet },
        { new: true, runValidators: true },
      ).exec();
      return updated ? toEventEntity(updated) : null;
    } catch (err) {
      if ((0, mongoErrors_1.isDuplicateKeyError)(err)) {
        throw new AppError_1.ConflictError(
          'EVENT_CODE_EXISTS',
          'An event with this code already exists',
        );
      }
      throw err;
    }
  }
  async deleteById(id) {
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
      return false;
    }
    const deleted = await Event_1.EventModel.findByIdAndDelete(id).exec();
    return deleted !== null;
  }
}
exports.MongoEventRepository = MongoEventRepository;
