import mongoose from 'mongoose';
import { Logger } from 'pino';

/**
 * Connects Mongoose to the configured MongoDB replica set or Atlas cluster.
 */
export async function connectMongo(uri: string, logger: Logger): Promise<typeof mongoose> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });
  logger.info('Connected to MongoDB');
  return mongoose;
}

/**
 * Checks whether the active Mongoose connection responds to an admin ping.
 */
export async function checkMongoHealth(): Promise<boolean> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return false;
  }
  await mongoose.connection.db.admin().ping();
  return true;
}

/**
 * Gracefully closes the Mongoose connection.
 */
export async function disconnectMongo(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
