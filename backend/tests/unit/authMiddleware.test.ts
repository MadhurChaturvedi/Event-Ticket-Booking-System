import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { createLogger } from '../../src/infra/logger';
import { ITokenRedisStore, TokenService } from '../../src/infra/tokenService';
import { authenticate } from '../../src/middleware/authenticate';
import { authorize } from '../../src/middleware/authorize';
import { errorHandler } from '../../src/middleware/errorHandler';
import { validate } from '../../src/middleware/validate';

const noopRedisStore: ITokenRedisStore = {
  get: async () => null,
  set: async () => 'OK',
  del: async () => 0,
  sadd: async () => 0,
  srem: async () => 0,
  smembers: async () => [],
  expire: async () => 1,
};

describe('authenticate, authorize, and validate middleware', () => {
  const logger = createLogger('silent');
  const tokenService = new TokenService({
    redis: noopRedisStore,
    jwtAccessSecret: 'test-jwt-access-secret-at-least-32-chars-long',
    jwtAccessExpiresIn: '15m',
    refreshTokenTtlSeconds: 604800,
    logger,
  });

  function buildApp() {
    const app = express();
    app.use(express.json());
    app.get('/protected', authenticate(tokenService), (req, res) => {
      res.status(200).json({ user: req.user });
    });
    app.get('/admin', authenticate(tokenService), authorize('admin'), (_req, res) => {
      res.status(200).json({ ok: true });
    });
    app.post(
      '/validated',
      validate({
        body: z.object({ count: z.number().int().min(1) }),
      }),
      (req, res) => {
        res.status(200).json(req.body);
      },
    );
    app.use(errorHandler(logger));
    return app;
  }

  it('rejects requests without Bearer token with 401', async () => {
    const res = await request(buildApp()).get('/protected');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('attaches req.user for valid Bearer JWT', async () => {
    const token = tokenService.issueAccessToken({
      sub: 'u-1',
      email: 'u1@example.com',
      role: 'user',
    });

    const res = await request(buildApp()).get('/protected').set('Authorization', `Bearer ${token}`);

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

    const res = await request(buildApp()).get('/admin').set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('allows admin role on admin route', async () => {
    const adminToken = tokenService.issueAccessToken({
      sub: 'a-1',
      email: 'admin@example.com',
      role: 'admin',
    });

    const res = await request(buildApp())
      .get('/admin')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('validates body via Zod and rejects invalid payloads with 400', async () => {
    const bad = await request(buildApp()).post('/validated').send({ count: 0 });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');

    const good = await request(buildApp()).post('/validated').send({ count: 3 });
    expect(good.status).toBe(200);
    expect(good.body).toEqual({ count: 3 });
  });
});
