'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
const bcrypt_1 = __importDefault(require('bcrypt'));
const zod_1 = require('zod');
const env_1 = require('../config/env');
const db_1 = require('../infra/db');
const logger_1 = require('../infra/logger');
const User_1 = require('../models/User');
const seedEnvSchema = zod_1.z.object({
  ADMIN_EMAIL: zod_1.z.string().trim().email().toLowerCase(),
  ADMIN_PASSWORD: zod_1.z.string().min(8),
  ADMIN_NAME: zod_1.z.string().trim().min(1).default('System Admin'),
});
/**
 * Idempotently seeds or promotes the configured admin account using ADMIN_EMAIL / ADMIN_PASSWORD.
 */
async function seedAdmin() {
  const config = (0, env_1.loadConfig)();
  const logger = (0, logger_1.createLogger)(config.logLevel);
  const parsed = seedEnvSchema.safeParse({
    ADMIN_EMAIL: config.adminEmail,
    ADMIN_PASSWORD: config.adminPassword,
    ADMIN_NAME: config.adminName,
  });
  if (!parsed.success) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD (>= 8 chars) must be configured in env');
  }
  await (0, db_1.connectMongo)(config.mongoUri, logger);
  await User_1.UserModel.init();
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = parsed.data;
  const passwordHash = await bcrypt_1.default.hash(ADMIN_PASSWORD, 10);
  const existing = await User_1.UserModel.findOne({ email: ADMIN_EMAIL }).exec();
  if (existing) {
    existing.role = 'admin';
    existing.name = ADMIN_NAME;
    existing.passwordHash = passwordHash;
    await existing.save();
    logger.info({ email: ADMIN_EMAIL }, 'Updated existing admin user');
  } else {
    await User_1.UserModel.create({
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      passwordHash,
      role: 'admin',
    });
    logger.info({ email: ADMIN_EMAIL }, 'Created initial admin user');
  }
  await (0, db_1.disconnectMongo)();
}
seedAdmin().catch((err) => {
  console.error('Admin seed failed:', err);
  process.exit(1);
});
