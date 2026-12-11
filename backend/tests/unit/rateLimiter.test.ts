import express from 'express';
import request from 'supertest';
import { Logger } from 'pino';
import { IRateLimitRedisStore, RateLimiter } from '../../src/infra/rateLimiter';
import { errorHandler } from '../../src/middleware/errorHandler';
import { createRateLimitMiddleware } from '../../src/middleware/rateLimit';

class InMemoryRateLimitRedis implements IRateLimitRedisStore {
  public readonly counts = new Map<string, number>();
  public shouldFail = false;

  async eval(
    _script: string,
    _numKeys: number,
    key: string,
    windowSeconds: number,
  ): Promise<[number, number]> {
    if (this.shouldFail) {
      throw new Error('Redis connection lost');
    }
    const next = (this.counts.get(key) ?? 0) + 1;
    this.counts.set(key, next);
    return [next, windowSeconds];
  }
}

function makeMockLogger(): Logger {
  return {
    warn: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    debug: jest.fn(),
  } as unknown as Logger;
}

describe('RateLimiter and rateLimit middleware', () => {
  it('allows requests up to maxRequests and blocks subsequent requests with retryAfterSeconds', async () => {
    const store = new InMemoryRateLimitRedis();
    const logger = makeMockLogger();
    const limiter = new RateLimiter(store, logger);

    const r1 = await limiter.consume('rl:test:1', 2, 60);
    const r2 = await limiter.consume('rl:test:1', 2, 60);
    const r3 = await limiter.consume('rl:test:1', 2, 60);

    expect(r1).toEqual({ allowed: true, remaining: 1, retryAfterSeconds: 60 });
    expect(r2).toEqual({ allowed: true, remaining: 0, retryAfterSeconds: 60 });
    expect(r3).toEqual({ allowed: false, remaining: 0, retryAfterSeconds: 60 });
  });

  it('fails OPEN and logs a warning when Redis errors', async () => {
    const store = new InMemoryRateLimitRedis();
    store.shouldFail = true;
    const logger = makeMockLogger();
    const limiter = new RateLimiter(store, logger);

    const res = await limiter.consume('rl:test:fail', 5, 60);

    expect(res.allowed).toBe(true);
    expect(logger.warn).toHaveBeenCalled();
  });

  it('returns 429 with Retry-After header when middleware limit is exceeded', async () => {
    const store = new InMemoryRateLimitRedis();
    const logger = makeMockLogger();
    const limiter = new RateLimiter(store, logger);

    const app = express();
    app.use(express.json());
    app.post(
      '/login',
      createRateLimitMiddleware({
        limiter,
        maxRequests: 2,
        windowSeconds: 60,
        keyGenerator: (req) => `rl:auth:${req.ip}:${String(req.body?.email ?? '').toLowerCase()}`,
      }),
      (_req, res) => {
        res.status(200).json({ ok: true });
      },
    );
    app.use(errorHandler(logger));

    await request(app).post('/login').send({ email: 'Alice@Example.com' }).expect(200);
    await request(app).post('/login').send({ email: 'alice@example.com' }).expect(200);

    const blocked = await request(app).post('/login').send({ email: 'alice@example.com' });
    expect(blocked.status).toBe(429);
    expect(blocked.headers['retry-after']).toBe('60');
    expect(blocked.body.error.code).toBe('RATE_LIMITED');

    // Different email should not share the same auth bucket
    await request(app).post('/login').send({ email: 'bob@example.com' }).expect(200);
  });
});
