import { ConflictError, UnauthorizedError } from '../../src/errors/AppError';
import { createLogger } from '../../src/infra/logger';
import { ITokenRedisStore, TokenService } from '../../src/infra/tokenService';
import {
  CreateUserData,
  IUserRepository,
  UserEntity,
} from '../../src/repositories/interfaces/IUserRepository';
import { AuthService } from '../../src/services/AuthService';

class FakeUserRepository implements IUserRepository {
  private users: UserEntity[] = [];
  private seq = 1;

  async create(data: CreateUserData): Promise<UserEntity> {
    const email = data.email.trim().toLowerCase();
    if (this.users.some((u) => u.email === email)) {
      throw new ConflictError('EMAIL_ALREADY_EXISTS', 'An account with this email already exists');
    }
    const now = new Date();
    const user: UserEntity = {
      id: `user-${this.seq++}`,
      name: data.name,
      email,
      passwordHash: data.passwordHash,
      role: data.role ?? 'user',
      createdAt: now,
      updatedAt: now,
    };
    this.users.push(user);
    return user;
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    const normalized = email.trim().toLowerCase();
    return this.users.find((u) => u.email === normalized) ?? null;
  }

  async findById(id: string): Promise<UserEntity | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }
}

class FakeTokenStore implements ITokenRedisStore {
  private kv = new Map<string, string>();
  private sets = new Map<string, Set<string>>();

  async get(key: string) {
    return this.kv.get(key) ?? null;
  }
  async set(key: string, value: string) {
    this.kv.set(key, value);
    return 'OK' as const;
  }
  async del(...keys: string[]) {
    let count = 0;
    for (const k of keys) {
      if (this.kv.delete(k)) count += 1;
      if (this.sets.delete(k)) count += 1;
    }
    return count;
  }
  async sadd(key: string, ...members: string[]) {
    const s = this.sets.get(key) ?? new Set<string>();
    this.sets.set(key, s);
    let added = 0;
    for (const m of members) {
      if (!s.has(m)) {
        s.add(m);
        added += 1;
      }
    }
    return added;
  }
  async srem(key: string, ...members: string[]) {
    const s = this.sets.get(key);
    if (!s) return 0;
    let removed = 0;
    for (const m of members) {
      if (s.delete(m)) removed += 1;
    }
    return removed;
  }
  async smembers(key: string) {
    return Array.from(this.sets.get(key) ?? []);
  }
  async expire() {
    return 1;
  }
}

describe('AuthService', () => {
  function makeAuthService() {
    const userRepo = new FakeUserRepository();
    const tokenService = new TokenService({
      redis: new FakeTokenStore(),
      jwtAccessSecret: 'test-jwt-access-secret-at-least-32-chars-long',
      jwtAccessExpiresIn: '15m',
      refreshTokenTtlSeconds: 604800,
      logger: createLogger('silent'),
    });
    const authService = new AuthService(userRepo, tokenService, 4);
    return { authService, userRepo, tokenService };
  }

  it('registers a user with hashed password and role=user', async () => {
    const { authService, userRepo } = makeAuthService();
    const user = await authService.register({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    expect(user).toEqual({
      id: expect.any(String),
      name: 'Alice',
      email: 'alice@example.com',
      role: 'user',
    });

    const stored = await userRepo.findByEmail('alice@example.com');
    expect(stored?.passwordHash).toBeDefined();
    expect(stored?.passwordHash).not.toBe('Password123!');
  });

  it('rejects duplicate email registration with ConflictError', async () => {
    const { authService } = makeAuthService();
    await authService.register({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    await expect(
      authService.register({
        name: 'Alice 2',
        email: 'ALICE@example.com',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('logs in valid user and returns accessToken, refreshToken, and sanitized user', async () => {
    const { authService, tokenService } = makeAuthService();
    await authService.register({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'Password123!',
    });

    const result = await authService.login({
      email: 'bob@example.com',
      password: 'Password123!',
    });

    expect(result.user.email).toBe('bob@example.com');
    expect(result.refreshToken).toBeTruthy();
    const verified = tokenService.verifyAccessToken(result.accessToken);
    expect(verified.sub).toBe(result.user.id);
    expect(verified.role).toBe('user');
  });

  it('rejects invalid password with UnauthorizedError', async () => {
    const { authService } = makeAuthService();
    await authService.register({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'Password123!',
    });

    await expect(
      authService.login({
        email: 'bob@example.com',
        password: 'WrongPassword!',
      }),
    ).rejects.toThrow(UnauthorizedError);
  });

  it('refreshes tokens and invalidates token on logout', async () => {
    const { authService } = makeAuthService();
    await authService.register({
      name: 'Cara',
      email: 'cara@example.com',
      password: 'Password123!',
    });

    const loginRes = await authService.login({
      email: 'cara@example.com',
      password: 'Password123!',
    });

    const refreshed = await authService.refresh(loginRes.refreshToken);
    expect(refreshed.refreshToken).not.toBe(loginRes.refreshToken);
    expect(refreshed.user.email).toBe('cara@example.com');

    await authService.logout(refreshed.refreshToken);
    await expect(authService.refresh(refreshed.refreshToken)).rejects.toThrow(UnauthorizedError);
  });
});
