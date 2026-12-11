import bcrypt from 'bcrypt';
import { z } from 'zod';
import { loadConfig } from '../config/env';
import { connectMongo, disconnectMongo } from '../infra/db';
import { createLogger } from '../infra/logger';
import { UserModel } from '../models/User';

const seedEnvSchema = z.object({
  ADMIN_EMAIL: z.string().trim().email().toLowerCase(),
  ADMIN_PASSWORD: z.string().min(8),
  ADMIN_NAME: z.string().trim().min(1).default('System Admin'),
});

/**
 * Idempotently seeds or promotes the configured admin account using ADMIN_EMAIL / ADMIN_PASSWORD.
 */
async function seedAdmin(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);
  const parsed = seedEnvSchema.safeParse({
    ADMIN_EMAIL: config.adminEmail,
    ADMIN_PASSWORD: config.adminPassword,
    ADMIN_NAME: config.adminName,
  });

  if (!parsed.success) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD (>= 8 chars) must be configured in env');
  }

  await connectMongo(config.mongoUri, logger);
  await UserModel.init();

  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = parsed.data;
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);

  const existing = await UserModel.findOne({ email: ADMIN_EMAIL }).exec();
  if (existing) {
    existing.role = 'admin';
    existing.name = ADMIN_NAME;
    existing.passwordHash = passwordHash;
    await existing.save();
    logger.info({ email: ADMIN_EMAIL }, 'Updated existing admin user');
  } else {
    await UserModel.create({
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      passwordHash,
      role: 'admin',
    });
    logger.info({ email: ADMIN_EMAIL }, 'Created initial admin user');
  }

  await disconnectMongo();
}

seedAdmin().catch((err) => {
  console.error('Admin seed failed:', err);
  process.exit(1);
});
