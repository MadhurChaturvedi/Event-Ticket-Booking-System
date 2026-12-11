import Redis from 'ioredis';
import { Logger } from 'pino';

/**
 * Creates a configured ioredis client with structured error logging.
 */
export function createRedisClient(redisUrl: string, logger: Logger): Redis {
  const client = new Redis(redisUrl, {
    maxRetriesPerRequest: 1,
    enableReadyCheck: true,
    connectTimeout: 3000,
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
export async function checkRedisHealth(client: Redis): Promise<boolean> {
  if (client.status !== 'ready') {
    return false;
  }
  const reply = await Promise.race([
    client.ping(),
    new Promise<string>((_, reject) =>
      setTimeout(() => reject(new Error('Redis ping timeout')), 1500),
    ),
  ]);
  return reply === 'PONG';
}
