import crypto from 'node:crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { Logger } from 'pino';
import { ServiceUnavailableError, UnauthorizedError } from '../errors/AppError';
import { UserRole } from '../models/User';

export interface ITokenRedisStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: 'EX', ttlSeconds: number): Promise<'OK' | null>;
  del(...keys: string[]): Promise<number>;
  sadd(key: string, ...members: string[]): Promise<number>;
  srem(key: string, ...members: string[]): Promise<number>;
  smembers(key: string): Promise<string[]>;
  expire(key: string, ttlSeconds: number): Promise<number>;
}

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
}

interface StoredRefreshRecord {
  hash: string;
  status: 'active' | 'used';
}

export interface TokenServiceConfig {
  redis: ITokenRedisStore;
  jwtAccessSecret: string;
  jwtAccessExpiresIn: string;
  refreshTokenTtlSeconds: number;
  logger: Logger;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function parseRawRefreshToken(rawToken: string): {
  userId: string;
  jti: string;
  secret: string;
} {
  const parts = rawToken.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new UnauthorizedError('INVALID_REFRESH_TOKEN', 'Invalid refresh token format');
  }
  return { userId: parts[0], jti: parts[1], secret: parts[2] };
}

function refreshKey(userId: string, jti: string): string {
  return `rt:${userId}:${jti}`;
}

function userIndexKey(userId: string): string {
  return `rt_idx:${userId}`;
}

/**
 * Handles JWT access token signing/verification and Redis-backed rotating refresh tokens.
 * Refresh token operations fail CLOSED when Redis is unavailable.
 */
export class TokenService {
  private readonly redis: ITokenRedisStore;
  private readonly jwtAccessSecret: string;
  private readonly jwtAccessExpiresIn: SignOptions['expiresIn'];
  private readonly refreshTokenTtlSeconds: number;
  private readonly logger: Logger;

  constructor(config: TokenServiceConfig) {
    this.redis = config.redis;
    this.jwtAccessSecret = config.jwtAccessSecret;
    this.jwtAccessExpiresIn = config.jwtAccessExpiresIn as SignOptions['expiresIn'];
    this.refreshTokenTtlSeconds = config.refreshTokenTtlSeconds;
    this.logger = config.logger;
  }

  /**
   * Issues a short-lived signed JWT access token.
   */
  issueAccessToken(payload: AccessTokenPayload): string {
    return jwt.sign(payload, this.jwtAccessSecret, {
      expiresIn: this.jwtAccessExpiresIn,
    });
  }

  /**
   * Verifies a JWT access token and returns its authenticated payload.
   */
  verifyAccessToken(token: string): AccessTokenPayload {
    try {
      const decoded = jwt.verify(token, this.jwtAccessSecret);
      if (typeof decoded !== 'object' || decoded === null || !decoded.sub) {
        throw new UnauthorizedError('INVALID_TOKEN', 'Invalid access token');
      }
      const { sub, email, role } = decoded as Partial<AccessTokenPayload>;
      if (
        typeof sub !== 'string' ||
        typeof email !== 'string' ||
        (role !== 'user' && role !== 'admin')
      ) {
        throw new UnauthorizedError('INVALID_TOKEN', 'Invalid access token claims');
      }
      return { sub, email, role };
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        throw err;
      }
      throw new UnauthorizedError('INVALID_TOKEN', 'Access token is invalid or expired');
    }
  }

  /**
   * Issues a new opaque refresh token stored under rt:{userId}:{jti} in Redis.
   */
  async issueRefreshToken(userId: string): Promise<string> {
    const jti = crypto.randomUUID();
    const secret = crypto.randomBytes(32).toString('hex');
    const record: StoredRefreshRecord = {
      hash: sha256Hex(secret),
      status: 'active',
    };

    try {
      await this.redis.set(
        refreshKey(userId, jti),
        JSON.stringify(record),
        'EX',
        this.refreshTokenTtlSeconds,
      );
      await this.redis.sadd(userIndexKey(userId), jti);
      await this.redis.expire(userIndexKey(userId), this.refreshTokenTtlSeconds);
    } catch (err) {
      this.logger.error({ err, userId }, 'Redis unavailable while issuing refresh token');
      throw new ServiceUnavailableError(
        'SESSION_STORE_UNAVAILABLE',
        'Authentication session store is temporarily unavailable',
      );
    }

    return `${userId}.${jti}.${secret}`;
  }

  /**
   * Rotates a refresh token. If an already-used token is replayed, revokes all user sessions.
   */
  async rotateRefreshToken(rawToken: string): Promise<{ userId: string; refreshToken: string }> {
    const { userId, jti, secret } = parseRawRefreshToken(rawToken);
    const key = refreshKey(userId, jti);

    let rawRecord: string | null;
    try {
      rawRecord = await this.redis.get(key);
    } catch (err) {
      this.logger.error({ err, userId }, 'Redis unavailable while rotating refresh token');
      throw new ServiceUnavailableError(
        'SESSION_STORE_UNAVAILABLE',
        'Authentication session store is temporarily unavailable',
      );
    }

    if (!rawRecord) {
      throw new UnauthorizedError('INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired');
    }

    const record = JSON.parse(rawRecord) as StoredRefreshRecord;
    if (!constantTimeHexEqual(sha256Hex(secret), record.hash)) {
      throw new UnauthorizedError('INVALID_REFRESH_TOKEN', 'Refresh token is invalid');
    }

    if (record.status === 'used') {
      this.logger.warn({ userId, jti }, 'Refresh token reuse detected; revoking all user tokens');
      await this.revokeAllUserTokens(userId);
      throw new UnauthorizedError(
        'REFRESH_TOKEN_REUSED',
        'Refresh token reuse detected; all sessions have been revoked',
      );
    }

    const usedRecord: StoredRefreshRecord = { hash: record.hash, status: 'used' };
    try {
      await this.redis.set(key, JSON.stringify(usedRecord), 'EX', this.refreshTokenTtlSeconds);
    } catch (err) {
      this.logger.error({ err, userId }, 'Redis unavailable while marking refresh token used');
      throw new ServiceUnavailableError(
        'SESSION_STORE_UNAVAILABLE',
        'Authentication session store is temporarily unavailable',
      );
    }

    const nextRefreshToken = await this.issueRefreshToken(userId);
    return { userId, refreshToken: nextRefreshToken };
  }

  /**
   * Revokes a single refresh token on logout. Fails closed if Redis is unavailable.
   */
  async revokeRefreshToken(rawToken: string): Promise<void> {
    const { userId, jti } = parseRawRefreshToken(rawToken);
    try {
      await this.redis.del(refreshKey(userId, jti));
      await this.redis.srem(userIndexKey(userId), jti);
    } catch (err) {
      this.logger.error({ err, userId }, 'Redis unavailable while revoking refresh token');
      throw new ServiceUnavailableError(
        'SESSION_STORE_UNAVAILABLE',
        'Authentication session store is temporarily unavailable',
      );
    }
  }

  /**
   * Revokes every refresh token associated with a user.
   */
  async revokeAllUserTokens(userId: string): Promise<void> {
    try {
      const idxKey = userIndexKey(userId);
      const jtis = await this.redis.smembers(idxKey);
      const keysToDelete = [...jtis.map((jti) => refreshKey(userId, jti)), idxKey];
      if (keysToDelete.length > 0) {
        await this.redis.del(...keysToDelete);
      }
    } catch (err) {
      this.logger.error({ err, userId }, 'Redis unavailable while revoking all user tokens');
      throw new ServiceUnavailableError(
        'SESSION_STORE_UNAVAILABLE',
        'Authentication session store is temporarily unavailable',
      );
    }
  }
}
