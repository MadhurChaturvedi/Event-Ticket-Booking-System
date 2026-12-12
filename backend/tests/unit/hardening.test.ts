import request from 'supertest';
import { createApp } from '../../src/app';
import { AppConfig } from '../../src/config/env';
import { createLogger } from '../../src/infra/logger';

describe('Security hardening (Helmet, CORS allow-list, body size & JSON parsing)', () => {
  const testConfig: AppConfig = {
    nodeEnv: 'test',
    port: 4000,
    mongoUri: 'mongodb://localhost:27017/events_test',
    redisUrl: 'redis://localhost:6379/1',
    jwtAccessSecret: 'test-jwt-access-secret-at-least-32-chars',
    jwtAccessExpiresIn: '15m',
    refreshTokenTtlSeconds: 604800,
    corsOrigins: ['https://app.stagepass.local'],
    cookieSecure: false,
    logLevel: 'silent',
  };

  function buildApp() {
    return createApp({
      config: testConfig,
      logger: createLogger('silent'),
      healthCheckers: {
        checkMongo: async () => true,
        checkRedis: async () => true,
      },
    });
  }

  it('sets Helmet security headers and removes x-powered-by', async () => {
    const res = await request(buildApp()).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('allows configured CORS origin and rejects unknown origins with 403', async () => {
    const allowed = await request(buildApp())
      .get('/api/health')
      .set('Origin', 'https://app.stagepass.local');
    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('https://app.stagepass.local');

    const denied = await request(buildApp())
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('CORS_ORIGIN_DENIED');
  });

  it('supports wildcard project patterns in corsOrigins while blocking unrelated origins', async () => {
    const app = createApp({
      config: {
        ...testConfig,
        corsOrigins: ['https://event-ticket-booking-system-*.vercel.app'],
      },
      logger: createLogger('silent'),
      healthCheckers: {
        checkMongo: async () => true,
        checkRedis: async () => true,
      },
    });

    const previewAllowed = await request(app)
      .get('/api/health')
      .set('Origin', 'https://event-ticket-booking-system-abc123.vercel.app');
    expect(previewAllowed.status).toBe(200);
    expect(previewAllowed.headers['access-control-allow-origin']).toBe(
      'https://event-ticket-booking-system-abc123.vercel.app',
    );

    const otherAppDenied = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil-site.vercel.app');
    expect(otherAppDenied.status).toBe(403);
  });

  it('rejects oversized JSON payloads (>16kb) with 413 and malformed JSON with 400', async () => {
    const app = buildApp();

    const hugePayload = { data: 'x'.repeat(20 * 1024) };
    const tooLarge = await request(app).post('/api/auth/login').send(hugePayload);
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.error.code).toBe('PAYLOAD_TOO_LARGE');

    const badJson = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(badJson.status).toBe(400);
    expect(badJson.body.error.code).toBe('INVALID_JSON');
  });
});
