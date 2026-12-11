import { RequestHandler } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import { TokenService } from '../infra/tokenService';

/**
 * Verifies the Bearer JWT access token and populates req.user.
 */
export function authenticate(tokenService: TokenService): RequestHandler {
  return (req, _res, next) => {
    const authHeader = req.header('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new UnauthorizedError('UNAUTHORIZED', 'Missing or invalid Authorization header'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new UnauthorizedError('UNAUTHORIZED', 'Missing access token'));
      return;
    }

    try {
      const payload = tokenService.verifyAccessToken(token);
      req.user = {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}
