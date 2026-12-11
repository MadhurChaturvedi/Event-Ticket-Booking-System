import { Logger } from 'pino';
import { CacheService, ICacheRedisStore } from '../../src/infra/cacheService';

class InMemoryCacheRedis implements ICacheRedisStore {
  public readonly kv = new Map<string, { value: string; ttl?: number }>();
  public shouldFail = false;

  async get(key: string): Promise<string | null> {
    if (this.shouldFail) throw new Error('Redis read failed');
    return this.kv.get(key)?.value ?? null;
  }

  async set(key: string, value: string, _mode: 'EX', ttlSeconds: number): Promise<'OK'> {
    if (this.shouldFail) throw new Error('Redis write failed');
    this.kv.set(key, { value, ttl: ttlSeconds });
    return 'OK';
  }

  async incr(key: string): Promise<number> {
    if (this.shouldFail) throw new Error('Redis incr failed');
    const next = Number(this.kv.get(key)?.value ?? '0') + 1;
    this.kv.set(key, { value: String(next) });
    return next;
  }
}

function makeMockLogger(): Logger {
  return {
    warn: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    debug: jest.fn(),
  } as unknown as Logger;
}

describe('CacheService', () => {
  it('builds deterministic events:v{version}:{sha1} keys regardless of query key order', async () => {
    const store = new InMemoryCacheRedis();
    const cache = new CacheService(store, makeMockLogger());

    const keyA = await cache.buildEventListKey({ page: 1, name: 'rock', category: 'concert' });
    const keyB = await cache.buildEventListKey({ category: 'concert', name: 'rock', page: 1 });

    expect(keyA).toBe(keyB);
    expect(keyA).toMatch(/^events:v1:[a-f0-9]{40}$/);
  });

  it('caches values with 60s TTL and invalidates cheaply via version bump', async () => {
    const store = new InMemoryCacheRedis();
    const cache = new CacheService(store, makeMockLogger());

    const keyV1 = await cache.buildEventListKey({ page: 1 });
    await cache.setJson(keyV1, { events: [{ id: '1' }] }, 60);
    expect(store.kv.get(keyV1)?.ttl).toBe(60);
    expect(await cache.getJson<{ events: { id: string }[] }>(keyV1)).toEqual({
      events: [{ id: '1' }],
    });

    await cache.bumpEventsVersion();
    const keyV2 = await cache.buildEventListKey({ page: 1 });
    expect(keyV2).toMatch(/^events:v2:[a-f0-9]{40}$/);
    expect(await cache.getJson(keyV2)).toBeNull();
  });

  it('fails OPEN and logs warnings when Redis throws on get, set, or bump', async () => {
    const store = new InMemoryCacheRedis();
    store.shouldFail = true;
    const logger = makeMockLogger();
    const cache = new CacheService(store, logger);

    const key = await cache.buildEventListKey({ page: 1 });
    expect(key).toMatch(/^events:v1:[a-f0-9]{40}$/);
    expect(await cache.getJson(key)).toBeNull();
    await expect(cache.setJson(key, { ok: true }, 60)).resolves.toBeUndefined();
    await expect(cache.bumpEventsVersion()).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalled();
  });
});
