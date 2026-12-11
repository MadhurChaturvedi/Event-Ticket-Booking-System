import { Request, RequestHandler } from 'express';
import { RateLimitError } from '../errors/AppError';
import { RateLimiter } from '../infra/rateLimiter';

export interface RateLimitOptions {
  limiter: RateLimiter;
  maxRequests: number;
  windowSeconds: number;
  keyGenerator: (req: Request) => string;
}

/**
 * Express middleware enforcing Redis rate limits with standard headers and 429 Retry-After.
 */
export function createRateLimitMiddleware(options: RateLimitOptions): RequestHandler {
  return async (req, res, next) => {
    try {
      const key = options.keyGenerator(req);
      const result = await options.limiter.consume(key, options.maxRequests, options.windowSeconds);

      res.setHeader('RateLimit-Limit', String(options.maxRequests));
      res.setHeader('RateLimit-Remaining', String(result.remaining));

      if (!result.allowed) {
        next(
          new RateLimitError('Too many requests, please try again later', result.retryAfterSeconds),
        );
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
