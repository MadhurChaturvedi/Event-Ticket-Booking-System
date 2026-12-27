'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const app_1 = require('./app');
const env_1 = require('./config/env');
const db_1 = require('./infra/db');
const logger_1 = require('./infra/logger');
const redis_1 = require('./infra/redis');
async function bootstrap() {
  const baseConfig = (0, env_1.loadConfig)();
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
  const logger = (0, logger_1.createLogger)(config.logLevel);
  await (0, db_1.connectMongo)(config.mongoUri, logger);
  const redisClient = (0, redis_1.createRedisClient)(config.redisUrl, logger);
  const deps = (0, app_1.buildAppDependencies)(config, logger, redisClient);
  const app = (0, app_1.createApp)(deps);
  const server = app.listen(config.port, () => {
    logger.info({ port: config.port, env: config.nodeEnv }, 'Backend server listening');
  });
  const shutdown = async (signal) => {
    logger.info({ signal }, 'Shutting down gracefully');
    server.close(async () => {
      await (0, db_1.disconnectMongo)();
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
