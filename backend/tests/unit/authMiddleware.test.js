'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
const express_1 = __importDefault(require('express'));
const supertest_1 = __importDefault(require('supertest'));
const zod_1 = require('zod');
const logger_1 = require('../../src/infra/logger');
const tokenService_1 = require('../../src/infra/tokenService');
const authenticate_1 = require('../../src/middleware/authenticate');
const authorize_1 = require('../../src/middleware/authorize');
const errorHandler_1 = require('../../src/middleware/errorHandler');
const validate_1 = require('../../src/middleware/validate');
const noopRedisStore = {
  get: async () => null,
  set: async () => 'OK',
  del: async () => 0,
  sadd: async () => 0,
  srem: async () => 0,
  smembers: async () => [],
  expire: async () => 1,
};
describe('authenticate, authorize, and validate middleware', () => {
  const logger = (0, logger_1.createLogger)('silent');
  const tokenService = new tokenService_1.TokenService({
    redis: noopRedisStore,
    jwtAccessSecret: 'test-jwt-access-secret-at-least-32-chars-long',
    jwtAccessExpiresIn: '15m',
    refreshTokenTtlSeconds: 604800,
    logger,
  });
  function buildApp() {
    const app = (0, express_1.default)();
    app.use(express_1.default.json());
    app.get('/protected', (0, authenticate_1.authenticate)(tokenService), (req, res) => {
      res.status(200).json({ user: req.user });
    });
    app.get(
      '/admin',
      (0, authenticate_1.authenticate)(tokenService),
      (0, authorize_1.authorize)('admin'),
      (_req, res) => {
        res.status(200).json({ ok: true });
      },
    );
    app.post(
      '/validated',
      (0, validate_1.validate)({
        body: zod_1.z.object({ count: zod_1.z.number().int().min(1) }),
      }),
      (req, res) => {
        res.status(200).json(req.body);
      },
    );
    app.use((0, errorHandler_1.errorHandler)(logger));
    return app;
  }
  it('rejects requests without Bearer token with 401', async () => {
    const res = await (0, supertest_1.default)(buildApp()).get('/protected');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
  it('attaches req.user for valid Bearer JWT', async () => {
    const token = tokenService.issueAccessToken({
      sub: 'u-1',
      email: 'u1@example.com',
      role: 'user',
    });
    const res = await (0, supertest_1.default)(buildApp())
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: 'u-1',
      email: 'u1@example.com',
      role: 'user',
    });
  });
  it('returns 403 FORBIDDEN when normal user accesses admin route', async () => {
    const userToken = tokenService.issueAccessToken({
      sub: 'u-1',
      email: 'u1@example.com',
      role: 'user',
    });
    const res = await (0, supertest_1.default)(buildApp())
      .get('/admin')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
  it('allows admin role on admin route', async () => {
    const adminToken = tokenService.issueAccessToken({
      sub: 'a-1',
      email: 'admin@example.com',
      role: 'admin',
    });
    const res = await (0, supertest_1.default)(buildApp())
      .get('/admin')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
  it('validates body via Zod and rejects invalid payloads with 400', async () => {
    const bad = await (0, supertest_1.default)(buildApp()).post('/validated').send({ count: 0 });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
    const good = await (0, supertest_1.default)(buildApp()).post('/validated').send({ count: 3 });
    expect(good.status).toBe(200);
    expect(good.body).toEqual({ count: 3 });
  });
});
