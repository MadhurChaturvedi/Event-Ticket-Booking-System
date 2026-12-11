import { Logger } from 'pino';
import { IIdempotencyRedisStore, IdempotencyService } from '../../src/infra/idempotencyService';

class InMemoryIdemRedis implements IIdempotencyRedisStore {
  public kv = new Map<string, { value: string; ttl: number }>();
  public shouldFail = false;

  async get(key: string): Promise<string | null> {
    if (this.shouldFail) throw new Error('Redis down');
    return this.kv.get(key)?.value ?? null;
  }

  async set(
    key: string,
    value: string,
    _ex: 'EX',
    ttlSeconds: number,
    nx?: 'NX',
  ): Promise<'OK' | null> {
    if (this.shouldFail) throw new Error('Redis down');
    if (nx === 'NX' && this.kv.has(key)) {
      return null;
    }
    this.kv.set(key, { value, ttl: ttlSeconds });
    return 'OK';
  }

  async del(...keys: string[]): Promise<number> {
    if (this.shouldFail) throw new Error('Redis down');
    let n = 0;
    for (const k of keys) {
      if (this.kv.delete(k)) n += 1;
    }
    return n;
  }
}

function makeMockLogger(): Logger {
  return { warn: jest.fn() } as unknown as Logger;
}

describe('IdempotencyService', () => {
  it('acquires NX lock, stores response with 24h TTL, and replays stored response', async () => {
    const store = new InMemoryIdemRedis();
    const service = new IdempotencyService(store, makeMockLogger());

    const first = await service.begin('user-1', 'event-1', 'key-abc');
    expect(first).toEqual({ state: 'acquired' });

    await service.complete('user-1', 'event-1', 'key-abc', 201, { booking: { id: 'b-1' } });
    expect(store.kv.get('idem:book:user-1:event-1:key-abc')?.ttl).toBe(86400);

    const replay = await service.begin('user-1', 'event-1', 'key-abc');
    expect(replay).toEqual({
      state: 'completed',
      statusCode: 201,
      body: { booking: { id: 'b-1' } },
    });
  });

  it('reports in_progress when lock is already held in pending state', async () => {
    const store = new InMemoryIdemRedis();
    const service = new IdempotencyService(store, makeMockLogger());

    await service.begin('user-1', 'event-1', 'key-xyz');
    const second = await service.begin('user-1', 'event-1', 'key-xyz');
    expect(second).toEqual({ state: 'in_progress' });

    await service.abort('user-1', 'event-1', 'key-xyz');
    const afterAbort = await service.begin('user-1', 'event-1', 'key-xyz');
    expect(afterAbort).toEqual({ state: 'acquired' });
  });

  it('fails OPEN with logged warning when Redis errors', async () => {
    const store = new InMemoryIdemRedis();
    store.shouldFail = true;
    const logger = makeMockLogger();
    const service = new IdempotencyService(store, logger);

    expect(await service.begin('u', 'e', 'k')).toEqual({ state: 'acquired' });
    await expect(service.complete('u', 'e', 'k', 201, {})).resolves.toBeUndefined();
    await expect(service.abort('u', 'e', 'k')).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalled();
  });
});
