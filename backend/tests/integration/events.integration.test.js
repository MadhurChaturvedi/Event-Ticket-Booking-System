'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
const bcrypt_1 = __importDefault(require('bcrypt'));
const mongoose_1 = __importDefault(require('mongoose'));
const supertest_1 = __importDefault(require('supertest'));
const User_1 = require('../../src/models/User');
const testContext_1 = require('../helpers/testContext');
jest.setTimeout(30000);
describe('Events CRUD integration (MongoDB Atlas + Redis Cloud)', () => {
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
    const created = await User_1.UserModel.create({
      name: role === 'admin' ? 'Admin User' : 'Regular User',
      email,
      passwordHash,
      role,
    });
    const res = await (0, supertest_1.default)(ctx.app)
      .post('/api/auth/login')
      .send({ email, password });
    return { token: res.body.accessToken, id: created._id.toString() };
  }
  it('requires JWT on GET /api/events and returns 403 for non-admin mutations', async () => {
    await (0, supertest_1.default)(ctx.app).get('/api/events').expect(401);
    const user = await loginAs('user', 'norm@example.com');
    const createRes = await (0, supertest_1.default)(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        eventCode: 'CON-1',
        name: 'Indie Night',
        venue: 'Club X',
        category: 'concert',
        dateTime: new Date(Date.now() + 86400_000).toISOString(),
        ticketPrice: 499.5,
        totalSeats: 100,
      });
    expect(createRes.status).toBe(403);
    expect(createRes.body.error.code).toBe('FORBIDDEN');
  });
  it('allows admin CRUD, enforces unique eventCode (409), and prevents PUT from altering seats', async () => {
    const admin = await loginAs('admin', 'admin@example.com');
    const futureSoon = new Date(Date.now() + 3600_000).toISOString();
    const futureLater = new Date(Date.now() + 7200_000).toISOString();
    const pastDate = new Date(Date.now() - 3600_000).toISOString();
    const c1 = await (0, supertest_1.default)(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        eventCode: '  rock-26  ',
        name: 'Rock 2026',
        venue: 'Arena A',
        category: 'concert',
        dateTime: futureLater,
        ticketPrice: 1299.99,
        totalSeats: 50,
      });
    expect(c1.status).toBe(201);
    expect(c1.body.event.eventCode).toBe('ROCK-26');
    expect(c1.body.event.ticketPrice).toBe(1299.99);
    expect(c1.body.event.seatsAvailable).toBe(50);
    // Duplicate eventCode on create -> 409
    const dupCreate = await (0, supertest_1.default)(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        eventCode: 'ROCK-26',
        name: 'Duplicate',
        venue: 'Arena B',
        category: 'concert',
        dateTime: futureSoon,
        ticketPrice: 500,
        totalSeats: 20,
      });
    expect(dupCreate.status).toBe(409);
    expect(dupCreate.body.error.code).toBe('EVENT_CODE_EXISTS');
    // Create second upcoming event & one past event
    const c2 = await (0, supertest_1.default)(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        eventCode: 'CONF-26',
        name: 'Tech Conf',
        venue: 'Hall B',
        category: 'conference',
        dateTime: futureSoon,
        ticketPrice: 750,
        totalSeats: 120,
      });
    expect(c2.status).toBe(201);
    await (0, supertest_1.default)(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        eventCode: 'PAST-25',
        name: 'Past Show',
        venue: 'Old Hall',
        category: 'theatre',
        dateTime: pastDate,
        ticketPrice: 200,
        totalSeats: 30,
      })
      .expect(201);
    // Duplicate eventCode on update -> 409
    const dupUpdate = await (0, supertest_1.default)(ctx.app)
      .put(`/api/events/${c2.body.event.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ eventCode: 'rock-26' });
    expect(dupUpdate.status).toBe(409);
    expect(dupUpdate.body.error.code).toBe('EVENT_CODE_EXISTS');
    // PUT cannot change seatsAvailable or totalSeats
    const updateRes = await (0, supertest_1.default)(ctx.app)
      .put(`/api/events/${c1.body.event.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        name: 'Rock 2026 Deluxe',
        seatsAvailable: 9999,
        totalSeats: 9999,
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.event.name).toBe('Rock 2026 Deluxe');
    expect(updateRes.body.event.seatsAvailable).toBe(50);
    expect(updateRes.body.event.totalSeats).toBe(50);
    // GET /api/events lists upcoming only, sorted ascending
    const user = await loginAs('user', 'viewer@example.com');
    const listRes = await (0, supertest_1.default)(ctx.app)
      .get('/api/events')
      .set('Authorization', `Bearer ${user.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.events.map((e) => e.eventCode)).toEqual(['CONF-26', 'ROCK-26']);
  });
  it('rejects DELETE /api/events/:id with 409 EVENT_HAS_BOOKINGS when confirmed booking exists', async () => {
    const admin = await loginAs('admin', 'admin2@example.com');
    const created = await (0, supertest_1.default)(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        eventCode: 'DEL-CHECK',
        name: 'Delete Check',
        venue: 'Stage 1',
        category: 'sports',
        dateTime: new Date(Date.now() + 86400_000).toISOString(),
        ticketPrice: 300,
        totalSeats: 40,
      });
    const eventId = created.body.event.id;
    await mongoose_1.default.connection.db.collection('bookings').insertOne({
      event: new mongoose_1.default.Types.ObjectId(eventId),
      user: new mongoose_1.default.Types.ObjectId(admin.id),
      tickets: 2,
      status: 'confirmed',
    });
    const blockedDelete = await (0, supertest_1.default)(ctx.app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(blockedDelete.status).toBe(409);
    expect(blockedDelete.body.error.code).toBe('EVENT_HAS_BOOKINGS');
  });
});
