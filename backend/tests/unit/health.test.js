'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
const supertest_1 = __importDefault(require('supertest'));
const app_1 = require('../../src/app');
const logger_1 = require('../../src/infra/logger');
describe('Health endpoint', () => {
  const testConfig = {
    nodeEnv: 'test',
    port: 4000,
    mongoUri: 'mongodb://localhost:27017/events_test',
    redisUrl: 'redis://localhost:6379/1',
    jwtAccessSecret: 'test-jwt-access-secret-at-least-32-chars',
    jwtAccessExpiresIn: '15m',
    refreshTokenTtlSeconds: 604800,
    corsOrigins: ['http://localhost:5173'],
    cookieSecure: false,
    logLevel: 'silent',
  };
  const logger = (0, logger_1.createLogger)('silent');
  it('returns 200 ok on GET /api/health when MongoDB and Redis are up', async () => {
    const app = (0, app_1.createApp)({
      config: testConfig,
      logger,
      healthCheckers: {
        checkMongo: async () => true,
        checkRedis: async () => true,
      },
    });
    const res = await (0, supertest_1.default)(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.checks).toEqual({ mongo: 'up', redis: 'up' });
    expect(typeof res.body.timestamp).toBe('string');
  });
  it('exposes GET /health alias returning 200 when healthy', async () => {
    const app = (0, app_1.createApp)({
      config: testConfig,
      logger,
      healthCheckers: {
        checkMongo: async () => true,
        checkRedis: async () => true,
      },
    });
    const res = await (0, supertest_1.default)(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
  it('exposes root GET / returning live server health check for deployed service URLs', async () => {
    const app = (0, app_1.createApp)({
      config: testConfig,
      logger,
      healthCheckers: {
        checkMongo: async () => true,
        checkRedis: async () => true,
      },
    });
    const res = await (0, supertest_1.default)(app).get('/');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.checks).toEqual({ mongo: 'up', redis: 'up' });
  });
  it('returns 503 degraded when Redis is down', async () => {
    const app = (0, app_1.createApp)({
      config: testConfig,
      logger,
      healthCheckers: {
        checkMongo: async () => true,
        checkRedis: async () => false,
      },
    });
    const res = await (0, supertest_1.default)(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
    expect(res.body.checks).toEqual({ mongo: 'up', redis: 'down' });
  });
  it('returns 503 degraded when MongoDB probe throws', async () => {
    const app = (0, app_1.createApp)({
      config: testConfig,
      logger,
      healthCheckers: {
        checkMongo: async () => {
          throw new Error('Mongo timeout');
        },
        checkRedis: async () => true,
      },
    });
    const res = await (0, supertest_1.default)(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
    expect(res.body.checks).toEqual({ mongo: 'down', redis: 'up' });
  });
});
