import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Express, RequestHandler } from 'express';
import helmet from 'helmet';
import Redis from 'ioredis';
import mongoose from 'mongoose';
import { Logger } from 'pino';
import pinoHttp from 'pino-http';
import { AppConfig } from './config/env';
import { AuthController } from './controllers/AuthController';
import { EventController } from './controllers/EventController';
import { HealthCheckers, HealthController } from './controllers/HealthController';
import { NotFoundError } from './errors/AppError';
import { checkMongoHealth } from './infra/db';
import { CacheService } from './infra/cacheService';
import { RateLimiter } from './infra/rateLimiter';
import { checkRedisHealth } from './infra/redis';
import { TokenService } from './infra/tokenService';
import { authenticate } from './middleware/authenticate';
import { createRateLimitMiddleware } from './middleware/rateLimit';
import { errorHandler } from './middleware/errorHandler';
import { requestIdMiddleware } from './middleware/requestId';
import { MongoEventRepository } from './repositories/MongoEventRepository';
import { MongoUserRepository } from './repositories/MongoUserRepository';
import { createApiRouter } from './routes';
import { AuthService } from './services/AuthService';
import { EventService, IConfirmedBookingChecker } from './services/EventService';

export interface AppDependencies {
  config: AppConfig;
  logger: Logger;
  healthCheckers: HealthCheckers;
  authService?: AuthService;
  eventService?: EventService;
  tokenService?: TokenService;
  rateLimiter?: RateLimiter;
}

function resolveGlobalRateLimitKey(req: express.Request, tokenService?: TokenService): string {
  if (req.user?.id) {
    return `rl:global:user:${req.user.id}`;
  }
  const authHeader = req.header('authorization');
  if (tokenService && authHeader?.startsWith('Bearer ')) {
    try {
      const payload = tokenService.verifyAccessToken(authHeader.slice('Bearer '.length).trim());
      return `rl:global:user:${payload.sub}`;
    } catch {
      // Fall back to IP keying if token is missing/expired
    }
  }
  return `rl:global:ip:${req.ip ?? 'unknown'}`;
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
  const authController = deps.authService
    ? new AuthController(deps.authService, deps.config)
    : undefined;
  const eventController = deps.eventService ? new EventController(deps.eventService) : undefined;
  const authenticateMiddleware = deps.tokenService ? authenticate(deps.tokenService) : undefined;

  let authRateLimiter: RequestHandler | undefined;
  let globalRateLimiter: RequestHandler | undefined;

  if (deps.rateLimiter) {
    authRateLimiter = createRateLimitMiddleware({
      limiter: deps.rateLimiter,
      maxRequests: 10,
      windowSeconds: 60,
      keyGenerator: (req) => {
        const rawEmail =
          typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : 'unknown';
        return `rl:auth:${req.ip ?? 'unknown'}:${rawEmail}`;
      },
    });

    globalRateLimiter = createRateLimitMiddleware({
      limiter: deps.rateLimiter,
      maxRequests: 100,
      windowSeconds: 60,
      keyGenerator: (req) => resolveGlobalRateLimitKey(req, deps.tokenService),
    });
  }

  app.get('/health', healthController.getHealth);
  app.use(
    '/api',
    createApiRouter({
      healthController,
      authController,
      eventController,
      authenticateMiddleware,
      authRateLimiter,
      globalRateLimiter,
    }),
  );

  app.use((_req, _res, next) => {
    next(new NotFoundError('ROUTE_NOT_FOUND', 'Route not found'));
  });

  app.use(errorHandler(deps.logger));

  return app;
}

/**
 * Wires production/integration dependencies against live MongoDB and Redis clients.
 */
export function buildAppDependencies(
  config: AppConfig,
  logger: Logger,
  redisClient: Redis,
): AppDependencies {
  const tokenService = new TokenService({
    redis: redisClient,
    jwtAccessSecret: config.jwtAccessSecret,
    jwtAccessExpiresIn: config.jwtAccessExpiresIn,
    refreshTokenTtlSeconds: config.refreshTokenTtlSeconds,
    logger,
  });
  const rateLimiter = new RateLimiter(redisClient, logger);
  const cacheService = new CacheService(redisClient, logger);
  const userRepo = new MongoUserRepository();
  const eventRepo = new MongoEventRepository();
  const bookingChecker: IConfirmedBookingChecker = {
    hasConfirmedBookingsForEvent: async (eventId: string) => {
      if (!mongoose.Types.ObjectId.isValid(eventId) || !mongoose.connection.db) {
        return false;
      }
      const count = await mongoose.connection.db.collection('bookings').countDocuments({
        event: new mongoose.Types.ObjectId(eventId),
        status: 'confirmed',
      });
      return count > 0;
    },
  };
  const authService = new AuthService(userRepo, tokenService);
  const eventService = new EventService(eventRepo, bookingChecker, cacheService);

  return {
    config,
    logger,
    healthCheckers: {
      checkMongo: checkMongoHealth,
      checkRedis: () => checkRedisHealth(redisClient),
    },
    authService,
    eventService,
    tokenService,
    rateLimiter,
  };
}
