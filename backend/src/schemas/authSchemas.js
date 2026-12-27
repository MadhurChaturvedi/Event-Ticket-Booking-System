'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.loginSchema = exports.registerSchema = void 0;
const zod_1 = require('zod');
exports.registerSchema = zod_1.z
  .object({
    name: zod_1.z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: zod_1.z.string().trim().email('Valid email is required').toLowerCase(),
    password: zod_1.z.string().min(8, 'Password must be at least 8 characters').max(128),
  })
  .strip();
exports.loginSchema = zod_1.z
  .object({
    email: zod_1.z.string().trim().email('Valid email is required').toLowerCase(),
    password: zod_1.z.string().min(1, 'Password is required').max(128),
  })
  .strip();
