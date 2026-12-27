'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
exports.createApp = createApp;
exports.buildAppDependencies = buildAppDependencies;
const cookie_parser_1 = __importDefault(require('cookie-parser'));
const cors_1 = __importDefault(require('cors'));
const express_1 = __importDefault(require('express'));
const helmet_1 = __importDefault(require('helmet'));
const pino_http_1 = __importDefault(require('pino-http'));
const swagger_ui_express_1 = __importDefault(require('swagger-ui-express'));
const AuthController_1 = require('./controllers/AuthController');
const BookingController_1 = require('./controllers/BookingController');
const EventController_1 = require('./controllers/EventController');
const HealthController_1 = require('./controllers/HealthController');
const openapi_1 = require('./docs/openapi');
const AppError_1 = require('./errors/AppError');
const cacheService_1 = require('./infra/cacheService');
const db_1 = require('./infra/db');
const idempotencyService_1 = require('./infra/idempotencyService');
const rateLimiter_1 = require('./infra/rateLimiter');
const redis_1 = require('./infra/redis');
const tokenService_1 = require('./infra/tokenService');
const authenticate_1 = require('./middleware/authenticate');
const errorHandler_1 = require('./middleware/errorHandler');
const rateLimit_1 = require('./middleware/rateLimit');
const requestId_1 = require('./middleware/requestId');
const MongoBookingRepository_1 = require('./repositories/MongoBookingRepository');
const MongoEventRepository_1 = require('./repositories/MongoEventRepository');
const MongoUserRepository_1 = require('./repositories/MongoUserRepository');
const routes_1 = require('./routes');
const AuthService_1 = require('./services/AuthService');
const BookingService_1 = require('./services/BookingService');
const EventService_1 = require('./services/EventService');
function resolveGlobalRateLimitKey(req, tokenService) {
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
function isOriginAllowed(origin, allowedPatterns) {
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
function createApp(deps) {
  const app = (0, express_1.default)();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(requestId_1.requestIdMiddleware);
  app.use((0, helmet_1.default)());
  app.use(
    (0, cors_1.default)({
      origin: (origin, callback) => {
        if (!origin || isOriginAllowed(origin, deps.config.corsOrigins)) {
          callback(null, true);
          return;
        }
        callback(
          new AppError_1.ForbiddenError(
            'CORS_ORIGIN_DENIED',
            `Origin ${origin} not allowed by CORS`,
          ),
        );
      },
      credentials: true,
    }),
  );
  app.use(express_1.default.json({ limit: '16kb' }));
  app.use((0, cookie_parser_1.default)());
  if (deps.config.nodeEnv !== 'test') {
    app.use(
      (0, pino_http_1.default)({
        logger: deps.logger,
        genReqId: (req) => req.requestId ?? '',
      }),
    );
  }
  const healthController = new HealthController_1.HealthController(deps.healthCheckers);
  const authController = deps.authService
    ? new AuthController_1.AuthController(deps.authService, deps.config)
    : undefined;
  const eventController = deps.eventService
    ? new EventController_1.EventController(deps.eventService)
    : undefined;
  const bookingController = deps.bookingService
    ? new BookingController_1.BookingController(deps.bookingService)
    : undefined;
  const authenticateMiddleware = deps.tokenService
    ? (0, authenticate_1.authenticate)(deps.tokenService)
    : undefined;
  let authRateLimiter;
  let globalRateLimiter;
  if (deps.rateLimiter) {
    authRateLimiter = (0, rateLimit_1.createRateLimitMiddleware)({
      limiter: deps.rateLimiter,
      maxRequests: 10,
      windowSeconds: 60,
      keyGenerator: (req) => {
        const rawEmail =
          typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : 'unknown';
        return `rl:auth:${req.ip ?? 'unknown'}:${rawEmail}`;
      },
    });
    globalRateLimiter = (0, rateLimit_1.createRateLimitMiddleware)({
      limiter: deps.rateLimiter,
      maxRequests: 100,
      windowSeconds: 60,
      keyGenerator: (req) => resolveGlobalRateLimitKey(req, deps.tokenService),
    });
  }
  app.get('/', healthController.getHealth);
  app.get('/health', healthController.getHealth);
  app.get('/api/docs.json', (_req, res) => {
    res.status(200).json(openapi_1.openApiSpec);
  });
  app.use(
    '/api/docs',
    swagger_ui_express_1.default.serve,
    swagger_ui_express_1.default.setup(openapi_1.openApiSpec),
  );
  app.use(
    '/api',
    (0, routes_1.createApiRouter)({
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
    next(new AppError_1.NotFoundError('ROUTE_NOT_FOUND', 'Route not found'));
  });
  app.use((0, errorHandler_1.errorHandler)(deps.logger));
  return app;
}
/**
 * Wires production/integration dependencies against live MongoDB and Redis clients.
 */
function buildAppDependencies(config, logger, redisClient) {
  const tokenService = new tokenService_1.TokenService({
    redis: redisClient,
    jwtAccessSecret: config.jwtAccessSecret,
    jwtAccessExpiresIn: config.jwtAccessExpiresIn,
    refreshTokenTtlSeconds: config.refreshTokenTtlSeconds,
    logger,
  });
  const rateLimiter = new rateLimiter_1.RateLimiter(redisClient, logger);
  const cacheService = new cacheService_1.CacheService(redisClient, logger);
  const idempotencyService = new idempotencyService_1.IdempotencyService(redisClient, logger);
  const userRepo = new MongoUserRepository_1.MongoUserRepository();
  const eventRepo = new MongoEventRepository_1.MongoEventRepository();
  const bookingRepo = new MongoBookingRepository_1.MongoBookingRepository();
  const authService = new AuthService_1.AuthService(userRepo, tokenService);
  const eventService = new EventService_1.EventService(eventRepo, bookingRepo, cacheService);
  const bookingService = new BookingService_1.BookingService(
    bookingRepo,
    cacheService,
    idempotencyService,
  );
  return {
    config,
    logger,
    healthCheckers: {
      checkMongo: db_1.checkMongoHealth,
      checkRedis: () => (0, redis_1.checkRedisHealth)(redisClient),
    },
    authService,
    eventService,
    bookingService,
    tokenService,
    rateLimiter,
  };
}
