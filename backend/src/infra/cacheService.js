'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
exports.CacheService = void 0;
const node_crypto_1 = __importDefault(require('node:crypto'));
const EVENTS_VERSION_KEY = 'events:version';
function normaliseQueryObject(query) {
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
class CacheService {
  redis;
  logger;
  constructor(redis, logger) {
    this.redis = redis;
    this.logger = logger;
  }
  async getEventsVersion() {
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
  async bumpEventsVersion() {
    try {
      await this.redis.incr(EVENTS_VERSION_KEY);
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        'Cache version bump failed; failing open',
      );
    }
  }
  async buildEventListKey(query) {
    const version = await this.getEventsVersion();
    const normalised = normaliseQueryObject(query);
    const hash = node_crypto_1.default.createHash('sha1').update(normalised).digest('hex');
    return `events:v${version}:${hash}`;
  }
  async getJson(key) {
    try {
      const raw = await this.redis.get(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err), key },
        'Cache read failed; failing open',
      );
      return null;
    }
  }
  async setJson(key, value, ttlSeconds = 60) {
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
exports.CacheService = CacheService;
