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
describe('OpenAPI documentation endpoints', () => {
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
  const app = (0, app_1.createApp)({
    config: testConfig,
    logger: (0, logger_1.createLogger)('silent'),
    healthCheckers: {
      checkMongo: async () => true,
      checkRedis: async () => true,
    },
  });
  it('serves OpenAPI JSON at /api/docs.json and Swagger UI at /api/docs/', async () => {
    const jsonRes = await (0, supertest_1.default)(app).get('/api/docs.json');
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.openapi).toBe('3.0.3');
    expect(jsonRes.body.paths['/events/{id}/book']).toBeDefined();
    const uiRes = await (0, supertest_1.default)(app).get('/api/docs/');
    expect(uiRes.status).toBe(200);
    expect(uiRes.text).toContain('Swagger UI');
  });
});
