import { ServiceUnavailableError, UnauthorizedError } from '../../src/errors/AppError';
import { createLogger } from '../../src/infra/logger';
import { ITokenRedisStore, TokenService } from '../../src/infra/tokenService';

class InMemoryRedisStore implements ITokenRedisStore {
  public readonly kv = new Map<string, { value: string; ttl: number }>();
  public readonly sets = new Map<string, Set<string>>();
  public shouldFail = false;

  private ensureAlive(): void {
    if (this.shouldFail) {
      throw new Error('ECONNREFUSED Redis down');
    }
  }

  async get(key: string): Promise<string | null> {
    this.ensureAlive();
    return this.kv.get(key)?.value ?? null;
  }

  async set(key: string, value: string, _mode: 'EX', ttlSeconds: number): Promise<'OK'> {
    this.ensureAlive();
    this.kv.set(key, { value, ttl: ttlSeconds });
    return 'OK';
  }

  async del(...keys: string[]): Promise<number> {
    this.ensureAlive();
    let count = 0;
    for (const key of keys) {
      if (this.kv.delete(key)) count += 1;
      if (this.sets.delete(key)) count += 1;
    }
    return count;
  }

  async sadd(key: string, ...members: string[]): Promise<number> {
    this.ensureAlive();
    let set = this.sets.get(key);
    if (!set) {
      set = new Set<string>();
      this.sets.set(key, set);
    }
    let added = 0;
    for (const m of members) {
      if (!set.has(m)) {
        set.add(m);
        added += 1;
      }
    }
    return added;
  }

  async srem(key: string, ...members: string[]): Promise<number> {
    this.ensureAlive();
    const set = this.sets.get(key);
    if (!set) return 0;
    let removed = 0;
    for (const m of members) {
      if (set.delete(m)) removed += 1;
    }
    return removed;
  }

  async smembers(key: string): Promise<string[]> {
    this.ensureAlive();
    return Array.from(this.sets.get(key) ?? []);
  }

  async expire(_key: string, _ttlSeconds: number): Promise<number> {
    this.ensureAlive();
    return 1;
  }
}

describe('TokenService', () => {
  const secret = 'test-jwt-access-secret-at-least-32-chars-long';
  const logger = createLogger('silent');

  function makeService(store = new InMemoryRedisStore()) {
    const service = new TokenService({
      redis: store,
      jwtAccessSecret: secret,
      jwtAccessExpiresIn: '15m',
      refreshTokenTtlSeconds: 604800,
      logger,
    });
    return { service, store };
  }

  it('issues and verifies an access JWT with sub, email, and role', () => {
    const { service } = makeService();
    const token = service.issueAccessToken({
      sub: 'user-1',
      email: 'alice@example.com',
      role: 'user',
    });

    const payload = service.verifyAccessToken(token);
    expect(payload.sub).toBe('user-1');
    expect(payload.email).toBe('alice@example.com');
    expect(payload.role).toBe('user');
  });

  it('rejects tampered or invalid access tokens with UnauthorizedError', () => {
    const { service } = makeService();
    expect(() => service.verifyAccessToken('not-a-valid-jwt')).toThrow(UnauthorizedError);
  });

  it('stores opaque refresh token under rt:{userId}:{jti} and rotates it once', async () => {
    const { service, store } = makeService();
    const rt1 = await service.issueRefreshToken('user-42');
    const [uid, jti] = rt1.split('.');

    expect(uid).toBe('user-42');
    expect(store.kv.has(`rt:user-42:${jti}`)).toBe(true);

    const rotated = await service.rotateRefreshToken(rt1);
    expect(rotated.userId).toBe('user-42');
    expect(rotated.refreshToken).not.toBe(rt1);

    const [, newJti] = rotated.refreshToken.split('.');
    expect(store.kv.has(`rt:user-42:${newJti}`)).toBe(true);
  });

  it('revokes ALL user tokens when a rotated refresh token is reused', async () => {
    const { service, store } = makeService();
    const rt1 = await service.issueRefreshToken('user-99');
    const otherSession = await service.issueRefreshToken('user-99');

    const rotated = await service.rotateRefreshToken(rt1);

    // Replay rt1 (already rotated)
    await expect(service.rotateRefreshToken(rt1)).rejects.toThrow(UnauthorizedError);

    // Both the rotated token and other session must now be revoked
    await expect(service.rotateRefreshToken(rotated.refreshToken)).rejects.toThrow(
      UnauthorizedError,
    );
    await expect(service.rotateRefreshToken(otherSession)).rejects.toThrow(UnauthorizedError);
    expect(store.kv.size).toBe(0);
  });

  it('deletes the refresh token on logout so it cannot be reused', async () => {
    const { service } = makeService();
    const rt = await service.issueRefreshToken('user-7');

    await service.revokeRefreshToken(rt);

    await expect(service.rotateRefreshToken(rt)).rejects.toThrow(UnauthorizedError);
  });

  it('fails CLOSED when Redis is unavailable during refresh or logout', async () => {
    const { service, store } = makeService();
    const rt = await service.issueRefreshToken('user-8');

    store.shouldFail = true;

    await expect(service.issueRefreshToken('user-8')).rejects.toThrow(ServiceUnavailableError);
    await expect(service.rotateRefreshToken(rt)).rejects.toThrow(ServiceUnavailableError);
    await expect(service.revokeRefreshToken(rt)).rejects.toThrow(ServiceUnavailableError);
  });
});
