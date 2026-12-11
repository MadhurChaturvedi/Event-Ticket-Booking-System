import { createApp } from './app';
import { loadConfig } from './config/env';
import { checkMongoHealth, connectMongo, disconnectMongo } from './infra/db';
import { createLogger } from './infra/logger';
import { checkRedisHealth, createRedisClient } from './infra/redis';

async function bootstrap(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);

  await connectMongo(config.mongoUri, logger);
  const redisClient = createRedisClient(config.redisUrl, logger);

  const app = createApp({
    config,
    logger,
    healthCheckers: {
      checkMongo: checkMongoHealth,
      checkRedis: () => checkRedisHealth(redisClient),
    },
  });

  const server = app.listen(config.port, () => {
    logger.info({ port: config.port, env: config.nodeEnv }, 'Backend server listening');
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down gracefully');
    server.close(async () => {
      await disconnectMongo();
      await redisClient.quit().catch(() => redisClient.disconnect());
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
