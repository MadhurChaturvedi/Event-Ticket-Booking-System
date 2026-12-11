import request from 'supertest';
import { createApp } from '../../src/app';
import { AppConfig } from '../../src/config/env';
import { createLogger } from '../../src/infra/logger';

describe('OpenAPI documentation endpoints', () => {
  const testConfig: AppConfig = {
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

  const app = createApp({
    config: testConfig,
    logger: createLogger('silent'),
    healthCheckers: {
      checkMongo: async () => true,
      checkRedis: async () => true,
    },
  });

  it('serves OpenAPI JSON at /api/docs.json and Swagger UI at /api/docs/', async () => {
    const jsonRes = await request(app).get('/api/docs.json');
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.openapi).toBe('3.0.3');
    expect(jsonRes.body.paths['/events/{id}/book']).toBeDefined();

    const uiRes = await request(app).get('/api/docs/');
    expect(uiRes.status).toBe(200);
    expect(uiRes.text).toContain('Swagger UI');
  });
});
