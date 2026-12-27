'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.AuthController = exports.REFRESH_COOKIE_NAME = void 0;
exports.REFRESH_COOKIE_NAME = 'refreshToken';
/**
 * HTTP controller for authentication endpoints.
 */
class AuthController {
  authService;
  config;
  constructor(authService, config) {
    this.authService = authService;
    this.config = config;
  }
  cookieOptions(req) {
    const isSecure =
      this.config.cookieSecure || req.secure || req.header('x-forwarded-proto') === 'https';
    return {
      httpOnly: true,
      sameSite: isSecure ? 'none' : 'lax',
      secure: isSecure,
      path: '/api/auth',
    };
  }
  setRefreshCookie(req, res, token) {
    res.cookie(exports.REFRESH_COOKIE_NAME, token, {
      ...this.cookieOptions(req),
      maxAge: this.config.refreshTokenTtlSeconds * 1000,
    });
  }
  clearRefreshCookie(req, res) {
    res.clearCookie(exports.REFRESH_COOKIE_NAME, this.cookieOptions(req));
  }
  register = async (req, res, next) => {
    try {
      const user = await this.authService.register(req.body);
      res.status(201).json({ user });
    } catch (err) {
      next(err);
    }
  };
  login = async (req, res, next) => {
    try {
      const result = await this.authService.login(req.body);
      this.setRefreshCookie(req, res, result.refreshToken);
      res.status(200).json({
        accessToken: result.accessToken,
        user: result.user,
      });
    } catch (err) {
      next(err);
    }
  };
  refresh = async (req, res, next) => {
    try {
      const rawToken = req.cookies?.[exports.REFRESH_COOKIE_NAME];
      const result = await this.authService.refresh(rawToken);
      this.setRefreshCookie(req, res, result.refreshToken);
      res.status(200).json({
        accessToken: result.accessToken,
        user: result.user,
      });
    } catch (err) {
      next(err);
    }
  };
  logout = async (req, res, next) => {
    try {
      const rawToken = req.cookies?.[exports.REFRESH_COOKIE_NAME];
      await this.authService.logout(rawToken);
      this.clearRefreshCookie(req, res);
      res.status(200).json({ message: 'Logged out successfully' });
    } catch (err) {
      next(err);
    }
  };
}
exports.AuthController = AuthController;
