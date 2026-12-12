import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Express, RequestHandler } from 'express';
import helmet from 'helmet';
import Redis from 'ioredis';
import { Logger } from 'pino';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { AppConfig } from './config/env';
import { AuthController } from './controllers/AuthController';
import { BookingController } from './controllers/BookingController';
import { EventController } from './controllers/EventController';
import { HealthCheckers, HealthController } from './controllers/HealthController';
import { openApiSpec } from './docs/openapi';
import { ForbiddenError, NotFoundError } from './errors/AppError';
import { CacheService } from './infra/cacheService';
import { checkMongoHealth } from './infra/db';
import { IdempotencyService } from './infra/idempotencyService';
import { RateLimiter } from './infra/rateLimiter';
import { checkRedisHealth } from './infra/redis';
import { TokenService } from './infra/tokenService';
import { authenticate } from './middleware/authenticate';
import { errorHandler } from './middleware/errorHandler';
import { createRateLimitMiddleware } from './middleware/rateLimit';
import { requestIdMiddleware } from './middleware/requestId';
import { MongoBookingRepository } from './repositories/MongoBookingRepository';
import { MongoEventRepository } from './repositories/MongoEventRepository';
import { MongoUserRepository } from './repositories/MongoUserRepository';
import { createApiRouter } from './routes';
import { AuthService } from './services/AuthService';
import { BookingService } from './services/BookingService';
import { EventService } from './services/EventService';

export interface AppDependencies {
  config: AppConfig;
  logger: Logger;
  healthCheckers: HealthCheckers;
  authService?: AuthService;
  eventService?: EventService;
  bookingService?: BookingService;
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

function isOriginAllowed(origin: string, allowedPatterns: string[]): boolean {
  const normalizedOrigin = origin.replace(/\/+$/, '');
  return allowedPatterns.some((pattern) => {
    const cleanPattern = pattern.replace(/\/+$/, '');
    if (!cleanPattern.includes('*')) {
      return normalizedOrigin === cleanPattern;
    }
    const regexStr =
      '^' +
      cleanPattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-zA-Z0-9-]+') +
      '$';
    return new RegExp(regexStr).test(normalizedOrigin);
  });
}

/**
 * Builds and configures the Express application with injected dependencies.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || isOriginAllowed(origin, deps.config.corsOrigins)) {
          callback(null, true);
          return;
        }
        callback(new ForbiddenError('CORS_ORIGIN_DENIED', `Origin ${origin} not allowed by CORS`));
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
  const bookingController = deps.bookingService
    ? new BookingController(deps.bookingService)
    : undefined;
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

  app.get('/', healthController.getHealth);
  app.get('/health', healthController.getHealth);
  app.get('/api/docs.json', (_req, res) => {
    res.status(200).json(openApiSpec);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.use(
    '/api',
    createApiRouter({
      healthController,
      authController,
      eventController,
      bookingController,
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
  const idempotencyService = new IdempotencyService(redisClient, logger);
  const userRepo = new MongoUserRepository();
  const eventRepo = new MongoEventRepository();
  const bookingRepo = new MongoBookingRepository();

  const authService = new AuthService(userRepo, tokenService);
  const eventService = new EventService(eventRepo, bookingRepo, cacheService);
  const bookingService = new BookingService(bookingRepo, cacheService, idempotencyService);

  return {
    config,
    logger,
    healthCheckers: {
      checkMongo: checkMongoHealth,
      checkRedis: () => checkRedisHealth(redisClient),
    },
    authService,
    eventService,
    bookingService,
    tokenService,
    rateLimiter,
  };
}
