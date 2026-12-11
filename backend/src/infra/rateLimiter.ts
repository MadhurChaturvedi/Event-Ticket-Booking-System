import { Logger } from 'pino';

export interface IRateLimitRedisStore {
  eval(script: string, numKeys: number, ...args: (string | number)[]): Promise<unknown>;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const FIXED_WINDOW_LUA = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1]))
end
local ttl = redis.call('TTL', KEYS[1])
if ttl < 0 then
  redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1]))
  ttl = tonumber(ARGV[1])
end
return { current, ttl }
`;

/**
 * Redis-backed fixed-window rate limiter using an atomic Lua script.
 * Fails OPEN with a logged warning if Redis is unavailable.
 */
export class RateLimiter {
  constructor(
    private readonly redis: IRateLimitRedisStore,
    private readonly logger: Logger,
  ) {}

  async consume(key: string, maxRequests: number, windowSeconds: number): Promise<RateLimitResult> {
    try {
      const raw = (await this.redis.eval(FIXED_WINDOW_LUA, 1, key, windowSeconds)) as [
        number | string,
        number | string,
      ];
      const count = Number(raw[0]);
      const ttl = Math.max(1, Number(raw[1]) || windowSeconds);
      const allowed = count <= maxRequests;
      const remaining = Math.max(0, maxRequests - count);
      return {
        allowed,
        remaining,
        retryAfterSeconds: ttl,
      };
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err), key },
        'Rate limiter Redis error; failing open',
      );
      return {
        allowed: true,
        remaining: maxRequests,
        retryAfterSeconds: 0,
      };
    }
  }
}
