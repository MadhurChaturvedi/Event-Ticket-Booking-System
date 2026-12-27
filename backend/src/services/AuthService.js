'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
exports.AuthService = void 0;
const bcrypt_1 = __importDefault(require('bcrypt'));
const AppError_1 = require('../errors/AppError');
function toPublicUser(user) {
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
class AuthService {
  userRepo;
  tokenService;
  bcryptRounds;
  constructor(userRepo, tokenService, bcryptRounds = 10) {
    this.userRepo = userRepo;
    this.tokenService = tokenService;
    this.bcryptRounds = bcryptRounds;
  }
  /**
   * Registers a new standard user ('user' role enforced) with a bcrypt-hashed password.
   */
  async register(input) {
    const passwordHash = await bcrypt_1.default.hash(input.password, this.bcryptRounds);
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
  async login(input) {
    const user = await this.userRepo.findByEmail(input.email);
    if (!user) {
      throw new AppError_1.UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password');
    }
    const passwordMatches = await bcrypt_1.default.compare(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw new AppError_1.UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password');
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
  async refresh(rawRefreshToken) {
    if (!rawRefreshToken) {
      throw new AppError_1.UnauthorizedError(
        'MISSING_REFRESH_TOKEN',
        'Refresh token cookie is required',
      );
    }
    const rotated = await this.tokenService.rotateRefreshToken(rawRefreshToken);
    const user = await this.userRepo.findById(rotated.userId);
    if (!user) {
      throw new AppError_1.UnauthorizedError(
        'INVALID_REFRESH_TOKEN',
        'User account no longer exists',
      );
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
  async logout(rawRefreshToken) {
    if (!rawRefreshToken) {
      return;
    }
    await this.tokenService.revokeRefreshToken(rawRefreshToken);
  }
}
exports.AuthService = AuthService;
