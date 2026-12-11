import crypto from 'node:crypto';
import { Logger } from 'pino';

export interface ICacheRedisStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: 'EX', ttlSeconds: number): Promise<'OK' | null>;
  incr(key: string): Promise<number>;
}

const EVENTS_VERSION_KEY = 'events:version';

function normaliseQueryObject(query: Record<string, unknown>): string {
  const entries = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => [key, value instanceof Date ? value.toISOString() : value]);

  return JSON.stringify(Object.fromEntries(entries));
}

/**
 * Versioned Redis cache-aside service for event list/search queries.
 * Fails OPEN with a logged warning whenever Redis is unavailable.
 */
export class CacheService {
  constructor(
    private readonly redis: ICacheRedisStore,
    private readonly logger: Logger,
  ) {}

  async getEventsVersion(): Promise<number> {
    try {
      const raw = await this.redis.get(EVENTS_VERSION_KEY);
      if (!raw) {
        return 1;
      }
      const parsed = Number.parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed + 1 : 1;
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        'Cache version read failed; defaulting to v1',
      );
      return 1;
    }
  }

  async bumpEventsVersion(): Promise<void> {
    try {
      await this.redis.incr(EVENTS_VERSION_KEY);
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        'Cache version bump failed; failing open',
      );
    }
  }

  async buildEventListKey(query: Record<string, unknown>): Promise<string> {
    const version = await this.getEventsVersion();
    const normalised = normaliseQueryObject(query);
    const hash = crypto.createHash('sha1').update(normalised).digest('hex');
    return `events:v${version}:${hash}`;
  }

  async getJson<T>(key: string): Promise<T | null> {
    try {
      const raw = await this.redis.get(key);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err), key },
        'Cache read failed; failing open',
      );
      return null;
    }
  }

  async setJson(key: string, value: unknown, ttlSeconds = 60): Promise<void> {
    try {
      await this.redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err), key },
        'Cache write failed; failing open',
      );
    }
  }
}
