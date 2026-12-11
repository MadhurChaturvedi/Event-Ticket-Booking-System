import { Express } from 'express';
import Redis from 'ioredis';
import mongoose from 'mongoose';
import { buildAppDependencies, createApp } from '../../src/app';
import { AppConfig, loadConfig } from '../../src/config/env';
import { connectMongo, disconnectMongo } from '../../src/infra/db';
import { createLogger } from '../../src/infra/logger';
import { createRedisClient } from '../../src/infra/redis';
import { BookingModel } from '../../src/models/Booking';
import { EventModel } from '../../src/models/Event';
import { UserModel } from '../../src/models/User';

export interface IntegrationTestContext {
  app: Express;
  config: AppConfig;
  redis: Redis;
  clearAll: () => Promise<void>;
  teardown: () => Promise<void>;
}

const TEST_REDIS_PREFIX = 'test:';

async function waitForRedisReady(client: Redis): Promise<void> {
  if (client.status === 'ready') return;
  await new Promise<void>((resolve, reject) => {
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

async function clearPrefixedRedisKeys(rawClient: Redis, prefix: string): Promise<void> {
  let cursor = '0';
  do {
    const [nextCursor, keys] = await rawClient.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 200);
    cursor = nextCursor;
    if (keys.length > 0) {
      await rawClient.del(...keys);
    }
  } while (cursor !== '0');
}

export async function setupIntegrationContext(): Promise<IntegrationTestContext> {
  process.env.NODE_ENV = 'test';
  const config = loadConfig();
  const logger = createLogger('silent');

  await connectMongo(config.mongoUri, logger);
  await Promise.all([UserModel.init(), EventModel.init(), BookingModel.init()]);

  const redis = createRedisClient(config.redisUrl, logger, TEST_REDIS_PREFIX);
  const rawRedis = new Redis(config.redisUrl, { connectTimeout: 5000 });
  await Promise.all([waitForRedisReady(redis), waitForRedisReady(rawRedis)]);

  const deps = buildAppDependencies(config, logger, redis);
  const app = createApp(deps);

  const clearAll = async () => {
    const collections = mongoose.connection.collections;
    await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
    await clearPrefixedRedisKeys(rawRedis, TEST_REDIS_PREFIX);
  };

  const teardown = async () => {
    await clearAll();
    await redis.quit().catch(() => redis.disconnect());
    await rawRedis.quit().catch(() => rawRedis.disconnect());
    await disconnectMongo();
  };

  return { app, config, redis, clearAll, teardown };
}
