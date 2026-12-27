'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
exports.loadConfig = loadConfig;
const dotenv_1 = __importDefault(require('dotenv'));
const zod_1 = require('zod');
dotenv_1.default.config();
const rawEnvSchema = zod_1.z.object({
  NODE_ENV: zod_1.z.enum(['development', 'test', 'production']).default('development'),
  PORT: zod_1.z.coerce.number().int().positive().max(65535).default(4000),
  MONGODB_URI: zod_1.z.string().min(1).optional(),
  MONGODB_TEST_URI: zod_1.z.string().min(1).optional(),
  REDIS_URL: zod_1.z.string().min(1).optional(),
  REDIS_TEST_URL: zod_1.z.string().min(1).optional(),
  JWT_ACCESS_SECRET: zod_1.z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: zod_1.z.string().min(1).default('15m'),
  REFRESH_TOKEN_TTL_SECONDS: zod_1.z.coerce.number().int().positive().default(604800),
  CORS_ORIGIN: zod_1.z
    .string()
    .min(1)
    .default(
      'http://localhost:5173,https://booking-system-henna-one.vercel.app,https://booking-system-*.vercel.app,https://event-ticket-booking-system.vercel.app,https://event-ticket-booking-system-*.vercel.app',
    ),
  COOKIE_SECURE: zod_1.z
    .enum(['true', 'false'])
    .default('false')
    .transform((val) => val === 'true'),
  LOG_LEVEL: zod_1.z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  ADMIN_EMAIL: zod_1.z.string().email().optional(),
  ADMIN_PASSWORD: zod_1.z.string().min(8).optional(),
  ADMIN_NAME: zod_1.z.string().min(1).optional(),
});
/**
 * Parses and validates environment variables against the application schema.
 * Selects test-specific MongoDB and Redis URLs when NODE_ENV is 'test'.
 */
function loadConfig(envInput = process.env) {
  const parsed = rawEnvSchema.safeParse(envInput);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const data = parsed.data;
  const isTest = data.NODE_ENV === 'test';
  const mongoUri = isTest ? (data.MONGODB_TEST_URI ?? data.MONGODB_URI) : data.MONGODB_URI;
  const redisUrl = isTest ? (data.REDIS_TEST_URL ?? data.REDIS_URL) : data.REDIS_URL;
  if (!mongoUri) {
    throw new Error(
      `Invalid environment configuration: ${isTest ? 'MONGODB_TEST_URI' : 'MONGODB_URI'} is required`,
    );
  }
  if (!redisUrl) {
    throw new Error(
      `Invalid environment configuration: ${isTest ? 'REDIS_TEST_URL' : 'REDIS_URL'} is required`,
    );
  }
  const corsOrigins = data.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return {
    nodeEnv: data.NODE_ENV,
    port: data.PORT,
    mongoUri,
    redisUrl,
    jwtAccessSecret: data.JWT_ACCESS_SECRET,
    jwtAccessExpiresIn: data.JWT_ACCESS_EXPIRES_IN,
    refreshTokenTtlSeconds: data.REFRESH_TOKEN_TTL_SECONDS,
    corsOrigins,
    cookieSecure: data.COOKIE_SECURE,
    logLevel: data.LOG_LEVEL,
    adminEmail: data.ADMIN_EMAIL,
    adminPassword: data.ADMIN_PASSWORD,
    adminName: data.ADMIN_NAME,
  };
}
