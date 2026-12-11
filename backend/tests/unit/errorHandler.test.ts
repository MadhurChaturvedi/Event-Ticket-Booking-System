import express, { Express } from 'express';
import request from 'supertest';
import { z } from 'zod';
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  UnprocessableError,
  ValidationError,
} from '../../src/errors/AppError';
import { createLogger } from '../../src/infra/logger';
import { errorHandler } from '../../src/middleware/errorHandler';
import { requestIdMiddleware } from '../../src/middleware/requestId';

describe('AppError hierarchy and errorHandler middleware', () => {
  const silentLogger = createLogger('silent');

  function buildTestApp(routeHandler: express.RequestHandler): Express {
    const app = express();
    app.use(requestIdMiddleware);
    app.get('/test', routeHandler);
    app.use(errorHandler(silentLogger));
    return app;
  }

  it('creates AppError subclasses with expected HTTP status codes', () => {
    expect(new ValidationError('Invalid input', [{ field: 'email' }]).statusCode).toBe(400);
    expect(new UnauthorizedError().statusCode).toBe(401);
    expect(new ForbiddenError().statusCode).toBe(403);
    expect(new NotFoundError().statusCode).toBe(404);
    expect(new ConflictError('EVENT_CODE_EXISTS', 'Code already exists').statusCode).toBe(409);
    expect(new UnprocessableError('EVENT_STARTED', 'Event already started').statusCode).toBe(422);
    expect(new RateLimitError('Too many requests', 45).statusCode).toBe(429);
    expect(new ValidationError('x')).toBeInstanceOf(AppError);
  });

  it('formats AppError into standard error envelope', async () => {
    const app = buildTestApp((_req, _res, next) => {
      next(new ConflictError('EVENT_CODE_EXISTS', 'Event code already exists'));
    });

    const res = await request(app).get('/test');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: {
        code: 'EVENT_CODE_EXISTS',
        message: 'Event code already exists',
      },
    });
  });

  it('sets Retry-After header for RateLimitError', async () => {
    const app = buildTestApp((_req, _res, next) => {
      next(new RateLimitError('Slow down', 30));
    });

    const res = await request(app).get('/test');

    expect(res.status).toBe(429);
    expect(res.headers['retry-after']).toBe('30');
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });

  it('maps ZodError to 400 VALIDATION_ERROR with field details', async () => {
    const schema = z.object({ tickets: z.number().int().min(1) });
    const app = buildTestApp((_req, _res, next) => {
      try {
        schema.parse({ tickets: 0 });
      } catch (err) {
        next(err);
      }
    });

    const res = await request(app).get('/test');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(res.body.error.details[0]).toMatchObject({
      path: 'tickets',
    });
  });

  it('maps unexpected errors to 500 without leaking internal details', async () => {
    const app = buildTestApp(() => {
      throw new Error('Database password leaked');
    });

    const res = await request(app).get('/test');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
    });
  });

  it('attaches X-Request-Id header when absent and preserves incoming X-Request-Id', async () => {
    const app = buildTestApp((req, res) => {
      res.status(200).json({ requestId: req.requestId });
    });

    const resGenerated = await request(app).get('/test');
    expect(resGenerated.status).toBe(200);
    expect(resGenerated.headers['x-request-id']).toBeTruthy();
    expect(resGenerated.body.requestId).toBe(resGenerated.headers['x-request-id']);

    const resPreserved = await request(app).get('/test').set('X-Request-Id', 'req-abc-123');
    expect(resPreserved.headers['x-request-id']).toBe('req-abc-123');
    expect(resPreserved.body.requestId).toBe('req-abc-123');
  });
});
