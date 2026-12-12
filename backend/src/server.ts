import { buildAppDependencies, createApp } from './app';
import { loadConfig } from './config/env';
import { connectMongo, disconnectMongo } from './infra/db';
import { createLogger } from './infra/logger';
import { createRedisClient } from './infra/redis';

async function bootstrap(): Promise<void> {
  const baseConfig = loadConfig();
  const vercelProjectOrigins = [
    'https://booking-system-henna-one.vercel.app',
    'https://booking-system-*.vercel.app',
    'https://event-ticket-booking-system.vercel.app',
    'https://event-ticket-booking-system-*.vercel.app',
  ];
  const config = {
    ...baseConfig,
    corsOrigins: Array.from(new Set([...baseConfig.corsOrigins, ...vercelProjectOrigins])),
  };
  const logger = createLogger(config.logLevel);

  await connectMongo(config.mongoUri, logger);
  const redisClient = createRedisClient(config.redisUrl, logger);

  const deps = buildAppDependencies(config, logger, redisClient);
  const app = createApp(deps);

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
