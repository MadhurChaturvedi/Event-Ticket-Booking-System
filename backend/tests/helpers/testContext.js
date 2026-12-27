'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
exports.setupIntegrationContext = setupIntegrationContext;
const ioredis_1 = __importDefault(require('ioredis'));
const mongoose_1 = __importDefault(require('mongoose'));
const app_1 = require('../../src/app');
const env_1 = require('../../src/config/env');
const db_1 = require('../../src/infra/db');
const logger_1 = require('../../src/infra/logger');
const redis_1 = require('../../src/infra/redis');
const Booking_1 = require('../../src/models/Booking');
const Event_1 = require('../../src/models/Event');
const User_1 = require('../../src/models/User');
const TEST_REDIS_PREFIX = 'test:';
async function waitForRedisReady(client) {
  if (client.status === 'ready') return;
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Redis ready timeout')), 5000);
    client.once('ready', () => {
      clearTimeout(timer);
      resolve();
    });
    client.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}
async function clearPrefixedRedisKeys(rawClient, prefix) {
  let cursor = '0';
  do {
    const [nextCursor, keys] = await rawClient.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 200);
    cursor = nextCursor;
    if (keys.length > 0) {
      await rawClient.del(...keys);
    }
  } while (cursor !== '0');
}
async function setupIntegrationContext() {
  process.env.NODE_ENV = 'test';
  const config = (0, env_1.loadConfig)();
  const logger = (0, logger_1.createLogger)('silent');
  await (0, db_1.connectMongo)(config.mongoUri, logger);
  await Promise.all([
    User_1.UserModel.init(),
    Event_1.EventModel.init(),
    Booking_1.BookingModel.init(),
  ]);
  const redis = (0, redis_1.createRedisClient)(config.redisUrl, logger, TEST_REDIS_PREFIX);
  const rawRedis = new ioredis_1.default(config.redisUrl, { connectTimeout: 5000 });
  await Promise.all([waitForRedisReady(redis), waitForRedisReady(rawRedis)]);
  const deps = (0, app_1.buildAppDependencies)(config, logger, redis);
  const app = (0, app_1.createApp)(deps);
  const clearAll = async () => {
    const collections = mongoose_1.default.connection.collections;
    await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
    await clearPrefixedRedisKeys(rawRedis, TEST_REDIS_PREFIX);
  };
  const teardown = async () => {
    await clearAll();
    await redis.quit().catch(() => redis.disconnect());
    await rawRedis.quit().catch(() => rawRedis.disconnect());
    await (0, db_1.disconnectMongo)();
  };
  return { app, config, redis, clearAll, teardown };
}
