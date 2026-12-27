'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.createRateLimitMiddleware = createRateLimitMiddleware;
const AppError_1 = require('../errors/AppError');
/**
 * Express middleware enforcing Redis rate limits with standard headers and 429 Retry-After.
 */
function createRateLimitMiddleware(options) {
  return async (req, res, next) => {
    try {
      const key = options.keyGenerator(req);
      const result = await options.limiter.consume(key, options.maxRequests, options.windowSeconds);
      res.setHeader('RateLimit-Limit', String(options.maxRequests));
      res.setHeader('RateLimit-Remaining', String(result.remaining));
      if (!result.allowed) {
        next(
          new AppError_1.RateLimitError(
            'Too many requests, please try again later',
            result.retryAfterSeconds,
          ),
        );
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
