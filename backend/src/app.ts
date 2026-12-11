import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import { Logger } from 'pino';
import pinoHttp from 'pino-http';
import { AppConfig } from './config/env';
import { HealthCheckers, HealthController } from './controllers/HealthController';
import { NotFoundError } from './errors/AppError';
import { errorHandler } from './middleware/errorHandler';
import { requestIdMiddleware } from './middleware/requestId';
import { createApiRouter } from './routes';

export interface AppDependencies {
  config: AppConfig;
  logger: Logger;
  healthCheckers: HealthCheckers;
}

/**
 * Builds and configures the Express application with injected dependencies.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || deps.config.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());

  if (deps.config.nodeEnv !== 'test') {
    app.use(
      pinoHttp({
        logger: deps.logger,
        genReqId: (req) => req.requestId ?? '',
      }),
    );
  }

  const healthController = new HealthController(deps.healthCheckers);
  app.get('/health', healthController.getHealth);
  app.use('/api', createApiRouter({ healthController }));

  app.use((_req, _res, next) => {
    next(new NotFoundError('ROUTE_NOT_FOUND', 'Route not found'));
  });

  app.use(errorHandler(deps.logger));

  return app;
}
