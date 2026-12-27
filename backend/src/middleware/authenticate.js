'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.authenticate = authenticate;
const AppError_1 = require('../errors/AppError');
/**
 * Verifies the Bearer JWT access token and populates req.user.
 */
function authenticate(tokenService) {
  return (req, _res, next) => {
    const authHeader = req.header('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(
        new AppError_1.UnauthorizedError('UNAUTHORIZED', 'Missing or invalid Authorization header'),
      );
      return;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new AppError_1.UnauthorizedError('UNAUTHORIZED', 'Missing access token'));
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
