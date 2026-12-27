'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.IdempotencyService = void 0;
const IDEMPOTENCY_TTL_SECONDS = 86400; // 24 hours
const PENDING_LOCK_TTL_SECONDS = 60;
function makeKey(userId, eventId, idempotencyKey) {
  return `idem:book:${userId}:${eventId}:${idempotencyKey}`;
}
/**
 * Redis-backed idempotency guard for POST /events/:id/book using SET NX with a 24h TTL.
 * Fails OPEN on Redis failure while MongoDB's unique partial index still protects against duplicates.
 */
class IdempotencyService {
  redis;
  logger;
  constructor(redis, logger) {
    this.redis = redis;
    this.logger = logger;
  }
  async begin(userId, eventId, idempotencyKey) {
    const key = makeKey(userId, eventId, idempotencyKey);
    const pending = { state: 'pending' };
    try {
      const acquired = await this.redis.set(
        key,
        JSON.stringify(pending),
        'EX',
        PENDING_LOCK_TTL_SECONDS,
        'NX',
      );
      if (acquired === 'OK') {
        return { state: 'acquired' };
      }
      const existingRaw = await this.redis.get(key);
      if (!existingRaw) {
        return { state: 'acquired' };
      }
      const existing = JSON.parse(existingRaw);
      if (existing.state === 'completed' && existing.statusCode !== undefined) {
        return {
          state: 'completed',
          statusCode: existing.statusCode,
          body: existing.body,
        };
      }
      return { state: 'in_progress' };
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err), key },
        'Idempotency Redis check failed; failing open to MongoDB',
      );
      return { state: 'acquired' };
    }
  }
  async complete(userId, eventId, idempotencyKey, statusCode, body) {
    const key = makeKey(userId, eventId, idempotencyKey);
    const record = { state: 'completed', statusCode, body };
    try {
      await this.redis.set(key, JSON.stringify(record), 'EX', IDEMPOTENCY_TTL_SECONDS);
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err), key },
        'Idempotency Redis store failed',
      );
    }
  }
  async abort(userId, eventId, idempotencyKey) {
    const key = makeKey(userId, eventId, idempotencyKey);
    try {
      await this.redis.del(key);
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err), key },
        'Idempotency Redis cleanup failed',
      );
    }
  }
}
exports.IdempotencyService = IdempotencyService;
