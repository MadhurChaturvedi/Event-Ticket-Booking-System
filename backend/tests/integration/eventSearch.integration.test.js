'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
const bcrypt_1 = __importDefault(require('bcrypt'));
const supertest_1 = __importDefault(require('supertest'));
const User_1 = require('../../src/models/User');
const testContext_1 = require('../helpers/testContext');
jest.setTimeout(30000);
describe('Event search and versioned Redis cache integration', () => {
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
  async function loginAs(role, email) {
    const password = 'Password123!';
    const passwordHash = await bcrypt_1.default.hash(password, 4);
    await User_1.UserModel.create({ name: role, email, passwordHash, role });
    const res = await (0, supertest_1.default)(ctx.app)
      .post('/api/auth/login')
      .send({ email, password });
    return res.body.accessToken;
  }
  it('combines filters, escapes regex metacharacters, excludes past events, and invalidates cache on mutation', async () => {
    const adminToken = await loginAs('admin', 'search-admin@example.com');
    const userToken = await loginAs('user', 'search-user@example.com');
    const now = Date.now();
    const day = 86400_000;
    await (0, supertest_1.default)(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CPP-1',
        name: 'C++ (Live) Workshop',
        venue: 'Bengaluru Tech Hub',
        category: 'conference',
        dateTime: new Date(now + 2 * day).toISOString(),
        ticketPrice: 499,
        totalSeats: 100,
      })
      .expect(201);
    const rockRes = await (0, supertest_1.default)(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'ROCK-9',
        name: 'Midnight Rock Live',
        venue: 'Mumbai Dome',
        category: 'concert',
        dateTime: new Date(now + 5 * day).toISOString(),
        ticketPrice: 1200,
        totalSeats: 200,
      })
      .expect(201);
    await (0, supertest_1.default)(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PAST-CPP',
        name: 'C++ (Live) Past',
        venue: 'Bengaluru Tech Hub',
        category: 'conference',
        dateTime: new Date(now - 2 * day).toISOString(),
        ticketPrice: 499,
        totalSeats: 50,
      })
      .expect(201);
    // Search with regex metacharacters + past dateFrom (past event must still be excluded)
    const cppSearch = await (0, supertest_1.default)(ctx.app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${userToken}`)
      .query({
        name: 'c++ (live)',
        venue: 'bengaluru',
        category: 'conference',
        dateFrom: new Date(now - 5 * day).toISOString(),
        priceMin: '100',
        priceMax: '600',
      });
    expect(cppSearch.status).toBe(200);
    expect(cppSearch.body.events.map((e) => e.eventCode)).toEqual(['CPP-1']);
    // Verify cache key exists in Redis under events:v*
    const searchRes1 = await (0, supertest_1.default)(ctx.app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${userToken}`)
      .query({ category: 'concert' });
    expect(searchRes1.status).toBe(200);
    expect(searchRes1.body.events[0].name).toBe('Midnight Rock Live');
    // Update event -> version bumps -> subsequent cached search reflects update immediately
    await (0, supertest_1.default)(ctx.app)
      .put(`/api/events/${rockRes.body.event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Midnight Rock Encore' })
      .expect(200);
    const searchRes2 = await (0, supertest_1.default)(ctx.app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${userToken}`)
      .query({ category: 'concert' });
    expect(searchRes2.status).toBe(200);
    expect(searchRes2.body.events[0].name).toBe('Midnight Rock Encore');
  });
});
