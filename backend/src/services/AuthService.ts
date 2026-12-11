import bcrypt from 'bcrypt';
import { UnauthorizedError } from '../errors/AppError';
import { TokenService } from '../infra/tokenService';
import { UserRole } from '../models/User';
import { IUserRepository, UserEntity } from '../repositories/interfaces/IUserRepository';
import { LoginInput, RegisterInput } from '../schemas/authSchemas';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthSessionResult {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
}

function toPublicUser(user: UserEntity): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

/**
 * Business logic for user registration, authentication, token refresh, and logout.
 */
export class AuthService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly tokenService: TokenService,
    private readonly bcryptRounds = 10,
  ) {}

  /**
   * Registers a new standard user ('user' role enforced) with a bcrypt-hashed password.
   */
  async register(input: RegisterInput): Promise<PublicUser> {
    const passwordHash = await bcrypt.hash(input.password, this.bcryptRounds);
    const created = await this.userRepo.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'user',
    });
    return toPublicUser(created);
  }

  /**
   * Authenticates a user by email and password, issuing access and rotating refresh tokens.
   */
  async login(input: LoginInput): Promise<AuthSessionResult> {
    const user = await this.userRepo.findByEmail(input.email);
    if (!user) {
      throw new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const accessToken = this.tokenService.issueAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    const refreshToken = await this.tokenService.issueRefreshToken(user.id);

    return {
      accessToken,
      refreshToken,
      user: toPublicUser(user),
    };
  }

  /**
   * Rotates a valid refresh token and returns a fresh access token, refresh token, and user.
   */
  async refresh(rawRefreshToken: string | undefined): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw new UnauthorizedError('MISSING_REFRESH_TOKEN', 'Refresh token cookie is required');
    }

    const rotated = await this.tokenService.rotateRefreshToken(rawRefreshToken);
    const user = await this.userRepo.findById(rotated.userId);
    if (!user) {
      throw new UnauthorizedError('INVALID_REFRESH_TOKEN', 'User account no longer exists');
    }

    const accessToken = this.tokenService.issueAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      accessToken,
      refreshToken: rotated.refreshToken,
      user: toPublicUser(user),
    };
  }

  /**
   * Revokes the current refresh token in Redis on logout.
   */
  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) {
      return;
    }
    await this.tokenService.revokeRefreshToken(rawRefreshToken);
  }
}
