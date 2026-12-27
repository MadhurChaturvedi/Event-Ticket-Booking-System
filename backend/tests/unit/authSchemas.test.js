'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const authSchemas_1 = require('../../src/schemas/authSchemas');
describe('Auth Zod schemas', () => {
  it('normalises email to lowercase trimmed and validates register payload', () => {
    const parsed = authSchemas_1.registerSchema.parse({
      name: '  Alice Johnson  ',
      email: '  Alice@Example.COM ',
      password: 'Password123!',
    });
    expect(parsed).toEqual({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'Password123!',
    });
  });
  it('rejects password shorter than 8 characters', () => {
    const result = authSchemas_1.registerSchema.safeParse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'short',
    });
    expect(result.success).toBe(false);
  });
  it('strips unexpected role field from registration payload', () => {
    const parsed = authSchemas_1.registerSchema.parse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
      role: 'admin',
    });
    expect('role' in parsed).toBe(false);
  });
  it('normalises email and requires non-empty password for login', () => {
    const parsed = authSchemas_1.loginSchema.parse({
      email: '  BOB@EXAMPLE.COM ',
      password: 'Password123!',
    });
    expect(parsed).toEqual({
      email: 'bob@example.com',
      password: 'Password123!',
    });
  });
});
