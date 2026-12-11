import { loginSchema, registerSchema } from '../../src/schemas/authSchemas';

describe('Auth Zod schemas', () => {
  it('normalises email to lowercase trimmed and validates register payload', () => {
    const parsed = registerSchema.parse({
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
    const result = registerSchema.safeParse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'short',
    });

    expect(result.success).toBe(false);
  });

  it('strips unexpected role field from registration payload', () => {
    const parsed = registerSchema.parse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
      role: 'admin',
    });

    expect('role' in parsed).toBe(false);
  });

  it('normalises email and requires non-empty password for login', () => {
    const parsed = loginSchema.parse({
      email: '  BOB@EXAMPLE.COM ',
      password: 'Password123!',
    });

    expect(parsed).toEqual({
      email: 'bob@example.com',
      password: 'Password123!',
    });
  });
});
