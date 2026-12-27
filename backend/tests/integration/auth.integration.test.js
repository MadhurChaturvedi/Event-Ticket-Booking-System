'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
const supertest_1 = __importDefault(require('supertest'));
const testContext_1 = require('../helpers/testContext');
jest.setTimeout(30000);
describe('Auth integration (MongoDB Atlas + Redis Cloud)', () => {
  let ctx;
  beforeAll(async () => {
    ctx = await (0, testContext_1.setupIntegrationContext)();
  }, 20000);
  beforeEach(async () => {
    await ctx.clearAll();
  }, 15000);
  afterAll(async () => {
    await ctx.teardown();
  }, 15000);
  it('GET /api/health returns 200 when live MongoDB and Redis are up', async () => {
    const res = await (0, supertest_1.default)(ctx.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.checks).toEqual({ mongo: 'up', redis: 'up' });
  });
  it('registers a user, ignores role injection, and rejects duplicate email with 409', async () => {
    const createRes = await (0, supertest_1.default)(ctx.app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'Alice@Example.com',
      password: 'Password123!',
      role: 'admin',
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.user).toEqual({
      id: expect.any(String),
      name: 'Alice',
      email: 'alice@example.com',
      role: 'user',
    });
    const dupRes = await (0, supertest_1.default)(ctx.app).post('/api/auth/register').send({
      name: 'Alice Two',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });
  it('logs in, sets httpOnly refresh cookie, rotates token, and detects reuse', async () => {
    await (0, supertest_1.default)(ctx.app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'Password123!',
    });
    const loginRes = await (0, supertest_1.default)(ctx.app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.accessToken).toBeTruthy();
    expect(loginRes.body.user.email).toBe('bob@example.com');
    const cookies = loginRes.headers['set-cookie'];
    expect(Array.isArray(cookies)).toBe(true);
    expect(cookies[0]).toContain('refreshToken=');
    expect(cookies[0]).toContain('HttpOnly');
    // First refresh succeeds and rotates cookie
    const refreshRes = await (0, supertest_1.default)(ctx.app)
      .post('/api/auth/refresh')
      .set('Cookie', cookies[0]);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.accessToken).toBeTruthy();
    const rotatedCookies = refreshRes.headers['set-cookie'];
    expect(rotatedCookies[0]).toContain('refreshToken=');
    // Replaying old cookie detects reuse and revokes all user tokens
    const reuseRes = await (0, supertest_1.default)(ctx.app)
      .post('/api/auth/refresh')
      .set('Cookie', cookies[0]);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe('REFRESH_TOKEN_REUSED');
    // Even the rotated cookie is now revoked
    const afterReuseRes = await (0, supertest_1.default)(ctx.app)
      .post('/api/auth/refresh')
      .set('Cookie', rotatedCookies[0]);
    expect(afterReuseRes.status).toBe(401);
  });
  it('clears refresh cookie and revokes token on logout', async () => {
    await (0, supertest_1.default)(ctx.app).post('/api/auth/register').send({
      name: 'Cara',
      email: 'cara@example.com',
      password: 'Password123!',
    });
    const loginRes = await (0, supertest_1.default)(ctx.app).post('/api/auth/login').send({
      email: 'cara@example.com',
      password: 'Password123!',
    });
    const cookie = loginRes.headers['set-cookie'][0];
    const logoutRes = await (0, supertest_1.default)(ctx.app)
      .post('/api/auth/logout')
      .set('Cookie', cookie);
    expect(logoutRes.status).toBe(200);
    const refreshAfterLogout = await (0, supertest_1.default)(ctx.app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie);
    expect(refreshAfterLogout.status).toBe(401);
  });
  it('enforces auth rate limiting with 429 and Retry-After header after 10 attempts', async () => {
    const email = 'ratelimit@example.com';
    for (let i = 0; i < 10; i += 1) {
      const res = await (0, supertest_1.default)(ctx.app).post('/api/auth/login').send({
        email,
        password: 'WrongPassword!',
      });
      expect(res.status).toBe(401);
    }
    const limitedRes = await (0, supertest_1.default)(ctx.app).post('/api/auth/login').send({
      email,
      password: 'WrongPassword!',
    });
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.headers['retry-after']).toBeTruthy();
    expect(limitedRes.body.error.code).toBe('RATE_LIMITED');
  });
});
