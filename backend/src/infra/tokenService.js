'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
exports.TokenService = void 0;
const node_crypto_1 = __importDefault(require('node:crypto'));
const jsonwebtoken_1 = __importDefault(require('jsonwebtoken'));
const AppError_1 = require('../errors/AppError');
function sha256Hex(value) {
  return node_crypto_1.default.createHash('sha256').update(value).digest('hex');
}
function constantTimeHexEqual(a, b) {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) {
    return false;
  }
  return node_crypto_1.default.timingSafeEqual(bufA, bufB);
}
function parseRawRefreshToken(rawToken) {
  const parts = rawToken.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new AppError_1.UnauthorizedError('INVALID_REFRESH_TOKEN', 'Invalid refresh token format');
  }
  return { userId: parts[0], jti: parts[1], secret: parts[2] };
}
function refreshKey(userId, jti) {
  return `rt:${userId}:${jti}`;
}
function userIndexKey(userId) {
  return `rt_idx:${userId}`;
}
/**
 * Handles JWT access token signing/verification and Redis-backed rotating refresh tokens.
 * Refresh token operations fail CLOSED when Redis is unavailable.
 */
class TokenService {
  redis;
  jwtAccessSecret;
  jwtAccessExpiresIn;
  refreshTokenTtlSeconds;
  logger;
  constructor(config) {
    this.redis = config.redis;
    this.jwtAccessSecret = config.jwtAccessSecret;
    this.jwtAccessExpiresIn = config.jwtAccessExpiresIn;
    this.refreshTokenTtlSeconds = config.refreshTokenTtlSeconds;
    this.logger = config.logger;
  }
  /**
   * Issues a short-lived signed JWT access token.
   */
  issueAccessToken(payload) {
    return jsonwebtoken_1.default.sign(payload, this.jwtAccessSecret, {
      expiresIn: this.jwtAccessExpiresIn,
    });
  }
  /**
   * Verifies a JWT access token and returns its authenticated payload.
   */
  verifyAccessToken(token) {
    try {
      const decoded = jsonwebtoken_1.default.verify(token, this.jwtAccessSecret);
      if (typeof decoded !== 'object' || decoded === null || !decoded.sub) {
        throw new AppError_1.UnauthorizedError('INVALID_TOKEN', 'Invalid access token');
      }
      const { sub, email, role } = decoded;
      if (
        typeof sub !== 'string' ||
        typeof email !== 'string' ||
        (role !== 'user' && role !== 'admin')
      ) {
        throw new AppError_1.UnauthorizedError('INVALID_TOKEN', 'Invalid access token claims');
      }
      return { sub, email, role };
    } catch (err) {
      if (err instanceof AppError_1.UnauthorizedError) {
        throw err;
      }
      throw new AppError_1.UnauthorizedError('INVALID_TOKEN', 'Access token is invalid or expired');
    }
  }
  /**
   * Issues a new opaque refresh token stored under rt:{userId}:{jti} in Redis.
   */
  async issueRefreshToken(userId) {
    const jti = node_crypto_1.default.randomUUID();
    const secret = node_crypto_1.default.randomBytes(32).toString('hex');
    const record = {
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
      throw new AppError_1.ServiceUnavailableError(
        'SESSION_STORE_UNAVAILABLE',
        'Authentication session store is temporarily unavailable',
      );
    }
    return `${userId}.${jti}.${secret}`;
  }
  /**
   * Rotates a refresh token. If an already-used token is replayed, revokes all user sessions.
   */
  async rotateRefreshToken(rawToken) {
    const { userId, jti, secret } = parseRawRefreshToken(rawToken);
    const key = refreshKey(userId, jti);
    let rawRecord;
    try {
      rawRecord = await this.redis.get(key);
    } catch (err) {
      this.logger.error({ err, userId }, 'Redis unavailable while rotating refresh token');
      throw new AppError_1.ServiceUnavailableError(
        'SESSION_STORE_UNAVAILABLE',
        'Authentication session store is temporarily unavailable',
      );
    }
    if (!rawRecord) {
      throw new AppError_1.UnauthorizedError(
        'INVALID_REFRESH_TOKEN',
        'Refresh token is invalid or expired',
      );
    }
    const record = JSON.parse(rawRecord);
    if (!constantTimeHexEqual(sha256Hex(secret), record.hash)) {
      throw new AppError_1.UnauthorizedError('INVALID_REFRESH_TOKEN', 'Refresh token is invalid');
    }
    if (record.status === 'used') {
      this.logger.warn({ userId, jti }, 'Refresh token reuse detected; revoking all user tokens');
      await this.revokeAllUserTokens(userId);
      throw new AppError_1.UnauthorizedError(
        'REFRESH_TOKEN_REUSED',
        'Refresh token reuse detected; all sessions have been revoked',
      );
    }
    const usedRecord = { hash: record.hash, status: 'used' };
    try {
      await this.redis.set(key, JSON.stringify(usedRecord), 'EX', this.refreshTokenTtlSeconds);
    } catch (err) {
      this.logger.error({ err, userId }, 'Redis unavailable while marking refresh token used');
      throw new AppError_1.ServiceUnavailableError(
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
  async revokeRefreshToken(rawToken) {
    const { userId, jti } = parseRawRefreshToken(rawToken);
    try {
      await this.redis.del(refreshKey(userId, jti));
      await this.redis.srem(userIndexKey(userId), jti);
    } catch (err) {
      this.logger.error({ err, userId }, 'Redis unavailable while revoking refresh token');
      throw new AppError_1.ServiceUnavailableError(
        'SESSION_STORE_UNAVAILABLE',
        'Authentication session store is temporarily unavailable',
      );
    }
  }
  /**
   * Revokes every refresh token associated with a user.
   */
  async revokeAllUserTokens(userId) {
    try {
      const idxKey = userIndexKey(userId);
      const jtis = await this.redis.smembers(idxKey);
      const keysToDelete = [...jtis.map((jti) => refreshKey(userId, jti)), idxKey];
      if (keysToDelete.length > 0) {
        await this.redis.del(...keysToDelete);
      }
    } catch (err) {
      this.logger.error({ err, userId }, 'Redis unavailable while revoking all user tokens');
      throw new AppError_1.ServiceUnavailableError(
        'SESSION_STORE_UNAVAILABLE',
        'Authentication session store is temporarily unavailable',
      );
    }
  }
}
exports.TokenService = TokenService;
