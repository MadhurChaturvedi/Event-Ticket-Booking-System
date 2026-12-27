'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
exports.createRedisClient = createRedisClient;
exports.checkRedisHealth = checkRedisHealth;
const ioredis_1 = __importDefault(require('ioredis'));
/**
 * Creates a configured ioredis client with structured error logging.
 */
function createRedisClient(redisUrl, logger, keyPrefix) {
  const client = new ioredis_1.default(redisUrl, {
    keyPrefix,
    maxRetriesPerRequest: 1,
    enableReadyCheck: true,
    connectTimeout: 5000,
    retryStrategy: (times) => Math.min(times * 200, 2000),
  });
  client.on('connect', () => {
    logger.info('Redis client connected');
  });
  client.on('error', (err) => {
    logger.warn({ err: err.message }, 'Redis client error');
  });
  return client;
}
/**
 * Probes Redis availability using PING with a short timeout.
 */
async function checkRedisHealth(client) {
  if (client.status !== 'ready') {
    return false;
  }
  const reply = await Promise.race([
    client.ping(),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Redis ping timeout')), 1500)),
  ]);
  return reply === 'PONG';
}
