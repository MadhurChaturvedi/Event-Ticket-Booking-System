import mongoose, { Document, Model, Schema } from 'mongoose';
import { EVENT_CATEGORIES, EventCategory } from '../schemas/eventSchemas';

export interface EventDocument extends Document {
  _id: mongoose.Types.ObjectId;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPriceMinor: number;
  totalSeats: number;
  seatsAvailable: number;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<EventDocument>(
  {
    eventCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      minlength: 2,
      maxlength: 32,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    category: {
      type: String,
      enum: EVENT_CATEGORIES,
      required: true,
    },
    dateTime: {
      type: Date,
      required: true,
    },
    ticketPriceMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'ticketPriceMinor must be an integer',
      },
    },
    totalSeats: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'totalSeats must be an integer',
      },
    },
    seatsAvailable: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'seatsAvailable must be an integer',
      },
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

eventSchema.index({ eventCode: 1 }, { unique: true });
eventSchema.index({ dateTime: 1 });
eventSchema.index({ category: 1, dateTime: 1 });
eventSchema.index({ ticketPriceMinor: 1 });

export const EventModel: Model<EventDocument> =
  mongoose.models.Event ?? mongoose.model<EventDocument>('Event', eventSchema);
