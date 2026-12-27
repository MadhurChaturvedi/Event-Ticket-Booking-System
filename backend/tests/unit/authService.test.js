'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const AppError_1 = require('../../src/errors/AppError');
const logger_1 = require('../../src/infra/logger');
const tokenService_1 = require('../../src/infra/tokenService');
const AuthService_1 = require('../../src/services/AuthService');
class FakeUserRepository {
  users = [];
  seq = 1;
  async create(data) {
    const email = data.email.trim().toLowerCase();
    if (this.users.some((u) => u.email === email)) {
      throw new AppError_1.ConflictError(
        'EMAIL_ALREADY_EXISTS',
        'An account with this email already exists',
      );
    }
    const now = new Date();
    const user = {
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
  async findByEmail(email) {
    const normalized = email.trim().toLowerCase();
    return this.users.find((u) => u.email === normalized) ?? null;
  }
  async findById(id) {
    return this.users.find((u) => u.id === id) ?? null;
  }
}
class FakeTokenStore {
  kv = new Map();
  sets = new Map();
  async get(key) {
    return this.kv.get(key) ?? null;
  }
  async set(key, value) {
    this.kv.set(key, value);
    return 'OK';
  }
  async del(...keys) {
    let count = 0;
    for (const k of keys) {
      if (this.kv.delete(k)) count += 1;
      if (this.sets.delete(k)) count += 1;
    }
    return count;
  }
  async sadd(key, ...members) {
    const s = this.sets.get(key) ?? new Set();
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
  async srem(key, ...members) {
    const s = this.sets.get(key);
    if (!s) return 0;
    let removed = 0;
    for (const m of members) {
      if (s.delete(m)) removed += 1;
    }
    return removed;
  }
  async smembers(key) {
    return Array.from(this.sets.get(key) ?? []);
  }
  async expire() {
    return 1;
  }
}
describe('AuthService', () => {
  function makeAuthService() {
    const userRepo = new FakeUserRepository();
    const tokenService = new tokenService_1.TokenService({
      redis: new FakeTokenStore(),
      jwtAccessSecret: 'test-jwt-access-secret-at-least-32-chars-long',
      jwtAccessExpiresIn: '15m',
      refreshTokenTtlSeconds: 604800,
      logger: (0, logger_1.createLogger)('silent'),
    });
    const authService = new AuthService_1.AuthService(userRepo, tokenService, 4);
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
    ).rejects.toThrow(AppError_1.ConflictError);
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
    ).rejects.toThrow(AppError_1.UnauthorizedError);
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
    await expect(authService.refresh(refreshed.refreshToken)).rejects.toThrow(
      AppError_1.UnauthorizedError,
    );
  });
});
