'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
exports.connectMongo = connectMongo;
exports.checkMongoHealth = checkMongoHealth;
exports.disconnectMongo = disconnectMongo;
const mongoose_1 = __importDefault(require('mongoose'));
/**
 * Connects Mongoose to the configured MongoDB replica set or Atlas cluster.
 */
async function connectMongo(uri, logger) {
  mongoose_1.default.set('strictQuery', true);
  await mongoose_1.default.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });
  logger.info('Connected to MongoDB');
  return mongoose_1.default;
}
/**
 * Checks whether the active Mongoose connection responds to an admin ping.
 */
async function checkMongoHealth() {
  if (mongoose_1.default.connection.readyState !== 1 || !mongoose_1.default.connection.db) {
    return false;
  }
  await mongoose_1.default.connection.db.admin().ping();
  return true;
}
/**
 * Gracefully closes the Mongoose connection.
 */
async function disconnectMongo() {
  if (mongoose_1.default.connection.readyState !== 0) {
    await mongoose_1.default.disconnect();
  }
}
