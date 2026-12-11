import { Logger } from 'pino';

export interface IIdempotencyRedisStore {
  get(key: string): Promise<string | null>;
  set(
    key: string,
    value: string,
    mode: 'EX',
    ttlSeconds: number,
    condition?: 'NX',
  ): Promise<'OK' | null>;
  del(...keys: string[]): Promise<number>;
}

export type IdempotencyBeginResult =
  | { state: 'acquired' }
  | { state: 'in_progress' }
  | { state: 'completed'; statusCode: number; body: unknown };

interface StoredIdempotencyRecord {
  state: 'pending' | 'completed';
  statusCode?: number;
  body?: unknown;
}

const IDEMPOTENCY_TTL_SECONDS = 86400; // 24 hours
const PENDING_LOCK_TTL_SECONDS = 60;

function makeKey(userId: string, eventId: string, idempotencyKey: string): string {
  return `idem:book:${userId}:${eventId}:${idempotencyKey}`;
}

/**
 * Redis-backed idempotency guard for POST /events/:id/book using SET NX with a 24h TTL.
 * Fails OPEN on Redis failure while MongoDB's unique partial index still protects against duplicates.
 */
export class IdempotencyService {
  constructor(
    private readonly redis: IIdempotencyRedisStore,
    private readonly logger: Logger,
  ) {}

  async begin(
    userId: string,
    eventId: string,
    idempotencyKey: string,
  ): Promise<IdempotencyBeginResult> {
    const key = makeKey(userId, eventId, idempotencyKey);
    const pending: StoredIdempotencyRecord = { state: 'pending' };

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

      const existing = JSON.parse(existingRaw) as StoredIdempotencyRecord;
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

  async complete(
    userId: string,
    eventId: string,
    idempotencyKey: string,
    statusCode: number,
    body: unknown,
  ): Promise<void> {
    const key = makeKey(userId, eventId, idempotencyKey);
    const record: StoredIdempotencyRecord = { state: 'completed', statusCode, body };
    try {
      await this.redis.set(key, JSON.stringify(record), 'EX', IDEMPOTENCY_TTL_SECONDS);
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err), key },
        'Idempotency Redis store failed',
      );
    }
  }

  async abort(userId: string, eventId: string, idempotencyKey: string): Promise<void> {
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
