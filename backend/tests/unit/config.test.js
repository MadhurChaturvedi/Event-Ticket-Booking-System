'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const env_1 = require('../../src/config/env');
describe('loadConfig', () => {
  const validEnv = {
    NODE_ENV: 'development',
    PORT: '4000',
    MONGODB_URI: 'mongodb://localhost:27017/events_dev?replicaSet=rs0',
    MONGODB_TEST_URI: 'mongodb://localhost:27017/events_test?replicaSet=rs0',
    REDIS_URL: 'redis://localhost:6379/0',
    REDIS_TEST_URL: 'redis://localhost:6379/1',
    JWT_ACCESS_SECRET: 'super-secret-jwt-access-key-at-least-32-chars',
    JWT_ACCESS_EXPIRES_IN: '15m',
    REFRESH_TOKEN_TTL_SECONDS: '604800',
    CORS_ORIGIN: 'http://localhost:5173,http://localhost:3000',
    COOKIE_SECURE: 'false',
    LOG_LEVEL: 'info',
  };
  it('parses valid environment variables and applies defaults', () => {
    const config = (0, env_1.loadConfig)(validEnv);
    expect(config.nodeEnv).toBe('development');
    expect(config.port).toBe(4000);
    expect(config.mongoUri).toBe('mongodb://localhost:27017/events_dev?replicaSet=rs0');
    expect(config.redisUrl).toBe('redis://localhost:6379/0');
    expect(config.jwtAccessSecret).toBe('super-secret-jwt-access-key-at-least-32-chars');
    expect(config.jwtAccessExpiresIn).toBe('15m');
    expect(config.refreshTokenTtlSeconds).toBe(604800);
    expect(config.corsOrigins).toEqual(['http://localhost:5173', 'http://localhost:3000']);
    expect(config.cookieSecure).toBe(false);
    expect(config.logLevel).toBe('info');
  });
  it('selects test MongoDB URI and test Redis URL when NODE_ENV is test', () => {
    const config = (0, env_1.loadConfig)({
      ...validEnv,
      NODE_ENV: 'test',
    });
    expect(config.nodeEnv).toBe('test');
    expect(config.mongoUri).toBe('mongodb://localhost:27017/events_test?replicaSet=rs0');
    expect(config.redisUrl).toBe('redis://localhost:6379/1');
  });
  it('throws a descriptive error when JWT_ACCESS_SECRET is too short', () => {
    expect(() =>
      (0, env_1.loadConfig)({
        ...validEnv,
        JWT_ACCESS_SECRET: 'short',
      }),
    ).toThrow(/Invalid environment configuration/i);
  });
  it('throws when MONGODB_URI is missing in non-test environments', () => {
    const envWithoutMongo = { ...validEnv };
    delete envWithoutMongo.MONGODB_URI;
    expect(() => (0, env_1.loadConfig)(envWithoutMongo)).toThrow(
      /Invalid environment configuration/i,
    );
  });
  it('throws when PORT is invalid', () => {
    expect(() =>
      (0, env_1.loadConfig)({
        ...validEnv,
        PORT: 'not-a-number',
      }),
    ).toThrow(/Invalid environment configuration/i);
  });
});
