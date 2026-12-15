import bcrypt from 'bcrypt';
import request from 'supertest';
import { BookingModel } from '../../src/models/Booking';
import { EventModel } from '../../src/models/Event';
import { UserModel } from '../../src/models/User';
import { IntegrationTestContext, setupIntegrationContext } from '../helpers/testContext';

jest.setTimeout(60000);

describe('Booking concurrency tests (MongoDB Atlas transactions)', () => {
  let ctx: IntegrationTestContext;

  beforeAll(async () => {
    ctx = await setupIntegrationContext();
  }, 20000);

  beforeEach(async () => {
    await ctx.clearAll();
  }, 15000);

  afterAll(async () => {
    await ctx.teardown();
  }, 15000);

  async function createUserAndLogin(role: 'user' | 'admin', email: string) {
    const password = 'Password123!';
    const passwordHash = await bcrypt.hash(password, 4);
    await UserModel.create({ name: role, email, passwordHash, role });
    const res = await request(ctx.app).post('/api/auth/login').send({ email, password });
    return res.body.accessToken as string;
  }

  it('allows exactly 10 out of 50 parallel bookings for a 10-seat event and leaves seatsAvailable at 0', async () => {
    const adminToken = await createUserAndLogin('admin', 'conc-admin@example.com');

    // Create 10 distinct users (each fires 5 parallel requests = 50 total parallel bookings)
    const userTokens = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        createUserAndLogin('user', `conc-user-${idx}@example.com`),
      ),
    );

    const evRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CONC-10',
        name: 'Limited Show',
        venue: 'Intimate Club',
        category: 'concert',
        dateTime: new Date(Date.now() + 86400_000).toISOString(),
        ticketPrice: 500,
        totalSeats: 10,
      })
      .expect(201);

    const eventId = evRes.body.event.id as string;

    const parallelRequests = userTokens.flatMap((token) =>
      Array.from({ length: 5 }, () =>
        request(ctx.app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 1 }),
      ),
    );

    const responses = await Promise.all(parallelRequests);

    const successes = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(successes).toHaveLength(10);
    expect(conflicts).toHaveLength(40);

    const updatedEvent = await EventModel.findById(eventId).exec();
    expect(updatedEvent?.seatsAvailable).toBe(0);

    const confirmedCount = await BookingModel.countDocuments({
      event: updatedEvent!._id,
      status: 'confirmed',
    }).exec();
    expect(confirmedCount).toBe(10);
    expect(updatedEvent!.seatsAvailable + confirmedCount).toBe(updatedEvent!.totalSeats);
  });

  it('enforces max 5 tickets per user under 15 parallel requests from the same user', async () => {
    const adminToken = await createUserAndLogin('admin', 'limit-conc-admin@example.com');
    const userToken = await createUserAndLogin('user', 'limit-conc-user@example.com');

    const evRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CONC-LIMIT-5',
        name: 'Quota Concurrency Show',
        venue: 'Arena',
        category: 'concert',
        dateTime: new Date(Date.now() + 86400_000).toISOString(),
        ticketPrice: 400,
        totalSeats: 15,
      })
      .expect(201);

    const eventId = evRes.body.event.id as string;

    const responses = await Promise.all(
      Array.from({ length: 15 }, () =>
        request(ctx.app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 1 }),
      ),
    );

    const successes = responses.filter((r) => r.status === 201);
    const limitRejected = responses.filter(
      (r) => r.status === 409 && r.body?.error?.code === 'TICKET_LIMIT_EXCEEDED',
    );

    expect(successes).toHaveLength(5);
    expect(limitRejected).toHaveLength(10);

    const updatedEvent = await EventModel.findById(eventId).exec();
    expect(updatedEvent?.seatsAvailable).toBe(10);
  });

  it('allows only one success when double-cancelling a booking in parallel', async () => {
    const adminToken = await createUserAndLogin('admin', 'dc-admin@example.com');
    const userToken = await createUserAndLogin('user', 'dc-user@example.com');

    const evRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'DC-1',
        name: 'Double Cancel Show',
        venue: 'Hall C',
        category: 'sports',
        dateTime: new Date(Date.now() + 86400_000).toISOString(),
        ticketPrice: 350,
        totalSeats: 10,
      })
      .expect(201);

    const eventId = evRes.body.event.id as string;

    const bookRes = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 })
      .expect(201);

    const bookingId = bookRes.body.booking.id as string;

    const [r1, r2] = await Promise.all([
      request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`),
      request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const evAfter = await EventModel.findById(eventId).exec();
    expect(evAfter?.seatsAvailable).toBe(10);
  });
});
