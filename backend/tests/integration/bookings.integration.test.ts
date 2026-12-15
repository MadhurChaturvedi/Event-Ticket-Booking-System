import bcrypt from 'bcrypt';
import request from 'supertest';
import { BookingModel } from '../../src/models/Booking';
import { EventModel } from '../../src/models/Event';
import { UserModel } from '../../src/models/User';
import { IntegrationTestContext, setupIntegrationContext } from '../helpers/testContext';

jest.setTimeout(40000);

describe('Bookings integration (MongoDB Atlas + Redis Cloud)', () => {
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
    const doc = await UserModel.create({ name: role, email, passwordHash, role });
    const res = await request(ctx.app).post('/api/auth/login').send({ email, password });
    return { token: res.body.accessToken as string, id: doc._id.toString() };
  }

  async function assertSeatInvariant(eventId: string) {
    const ev = await EventModel.findById(eventId).exec();
    expect(ev).not.toBeNull();
    const confirmed = await BookingModel.find({ event: ev!._id, status: 'confirmed' }).exec();
    const bookedSeats = confirmed.reduce((sum, b) => sum + b.tickets, 0);
    expect(ev!.seatsAvailable + bookedSeats).toBe(ev!.totalSeats);
  }

  it('rejects invalid ticket payloads without changing seatsAvailable', async () => {
    const admin = await createUserAndLogin('admin', 'book-admin1@example.com');
    const user = await createUserAndLogin('user', 'book-user1@example.com');

    const evRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        eventCode: 'VAL-1',
        name: 'Validation Show',
        venue: 'Hall 1',
        category: 'concert',
        dateTime: new Date(Date.now() + 86400_000).toISOString(),
        ticketPrice: 250,
        totalSeats: 15,
      })
      .expect(201);

    const eventId = evRes.body.event.id as string;
    const badPayloads: unknown[] = [
      { tickets: 1.5 },
      { tickets: '2' },
      { tickets: 0 },
      { tickets: -1 },
      { tickets: null },
      {},
    ];

    for (const payload of badPayloads) {
      const res = await request(ctx.app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send(payload as object);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    const dbEvent = await EventModel.findById(eventId).exec();
    expect(dbEvent?.seatsAvailable).toBe(15);
  });

  it('snapshots unit price, supports Idempotency-Key, add-seats, cancel, and preserves seat invariant', async () => {
    const admin = await createUserAndLogin('admin', 'book-admin2@example.com');
    const alice = await createUserAndLogin('user', 'alice-book@example.com');
    const bob = await createUserAndLogin('user', 'bob-book@example.com');

    const evRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        eventCode: 'SNAP-1',
        name: 'Snapshot Concert',
        venue: 'Stadium',
        category: 'concert',
        dateTime: new Date(Date.now() + 86400_000).toISOString(),
        ticketPrice: 499.5,
        totalSeats: 10,
      })
      .expect(201);
    const eventId = evRes.body.event.id as string;

    // Idempotent booking
    const b1 = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .set('Idempotency-Key', 'idem-alice-1')
      .send({ tickets: 3 })
      .expect(201);

    const b1Replay = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .set('Idempotency-Key', 'idem-alice-1')
      .send({ tickets: 3 })
      .expect(201);

    expect(b1Replay.body.booking.id).toBe(b1.body.booking.id);
    await assertSeatInvariant(eventId);

    // Price change after booking must NOT change existing booking's total
    await request(ctx.app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ ticketPrice: 999 })
      .expect(200);

    const aliceList = await request(ctx.app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${alice.token}`)
      .expect(200);
    expect(aliceList.body.bookings[0].unitPrice).toBe(499.5);
    expect(aliceList.body.bookings[0].totalPrice).toBe(1498.5);
    expect(aliceList.body.bookings[0].canCancel).toBe(true);

    // Non-owner cancel -> 404
    await request(ctx.app)
      .post(`/api/bookings/${b1.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${bob.token}`)
      .expect(404);

    // Non-admin add-seats -> 403
    await request(ctx.app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ seats: 5 })
      .expect(403);

    // Admin add-seats increments both totalSeats and seatsAvailable
    const added = await request(ctx.app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ seats: 5 })
      .expect(200);
    expect(added.body.event.totalSeats).toBe(15);
    expect(added.body.event.seatsAvailable).toBe(12);
    await assertSeatInvariant(eventId);

    // Owner cancel restores seats and prevents double cancel
    const cancelled = await request(ctx.app)
      .post(`/api/bookings/${b1.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`)
      .expect(200);
    expect(cancelled.body.booking.status).toBe('cancelled');
    expect(cancelled.body.booking.canCancel).toBe(false);
    await assertSeatInvariant(eventId);

    await request(ctx.app)
      .post(`/api/bookings/${b1.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`)
      .expect(409);
  });

  it('rejects booking and cancellation for started events with 422 EVENT_STARTED', async () => {
    const admin = await createUserAndLogin('admin', 'book-admin3@example.com');
    const user = await createUserAndLogin('user', 'book-user3@example.com');

    const evRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        eventCode: 'START-1',
        name: 'About To Start',
        venue: 'Venue',
        category: 'theatre',
        dateTime: new Date(Date.now() + 86400_000).toISOString(),
        ticketPrice: 200,
        totalSeats: 10,
      })
      .expect(201);
    const eventId = evRes.body.event.id as string;

    const booked = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ tickets: 2 })
      .expect(201);

    // Move event dateTime into the past
    await EventModel.findByIdAndUpdate(eventId, {
      dateTime: new Date(Date.now() - 60_000),
    }).exec();

    const bookAfterStart = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ tickets: 1 });
    expect(bookAfterStart.status).toBe(422);
    expect(bookAfterStart.body.error.code).toBe('EVENT_STARTED');

    const cancelAfterStart = await request(ctx.app)
      .post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${user.token}`);
    expect(cancelAfterStart.status).toBe(422);
    expect(cancelAfterStart.body.error.code).toBe('EVENT_STARTED');
  });

  it('caps confirmed bookings at 5 tickets per user per event and restores quota on cancellation', async () => {
    const admin = await createUserAndLogin('admin', 'limit-admin@example.com');
    const alice = await createUserAndLogin('user', 'limit-alice@example.com');
    const bob = await createUserAndLogin('user', 'limit-bob@example.com');

    const evRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        eventCode: 'MAX-5',
        name: 'Max Five Show',
        venue: 'Main Hall',
        category: 'concert',
        dateTime: new Date(Date.now() + 86400_000).toISOString(),
        ticketPrice: 300,
        totalSeats: 20,
      })
      .expect(201);
    const eventId = evRes.body.event.id as string;

    // 6 in a single request -> 400 validation error
    await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 6 })
      .expect(400);

    // 3 + 2 = 5 allowed
    const b1 = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 3 })
      .expect(201);

    await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 2 })
      .expect(201);

    // 6th ticket for alice -> 409 TICKET_LIMIT_EXCEEDED and seats remain 15
    const overLimit = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 1 });
    expect(overLimit.status).toBe(409);
    expect(overLimit.body.error.code).toBe('TICKET_LIMIT_EXCEEDED');
    await assertSeatInvariant(eventId);

    const dbEvent = await EventModel.findById(eventId).exec();
    expect(dbEvent?.seatsAvailable).toBe(15);

    // Another user (bob) has an independent 5-ticket quota
    await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ tickets: 5 })
      .expect(201);

    // Alice cancels 3 tickets -> can now book up to 3 more
    await request(ctx.app)
      .post(`/api/bookings/${b1.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`)
      .expect(200);

    await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 3 })
      .expect(201);

    await assertSeatInvariant(eventId);
  });
});
