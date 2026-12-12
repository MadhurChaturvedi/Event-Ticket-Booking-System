import { NextFunction, Request, Response } from 'express';
import { AppConfig } from '../config/env';
import { AuthService } from '../services/AuthService';

export const REFRESH_COOKIE_NAME = 'refreshToken';

/**
 * HTTP controller for authentication endpoints.
 */
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: AppConfig,
  ) {}

  private cookieOptions(req: Request) {
    const isSecure =
      this.config.cookieSecure || req.secure || req.header('x-forwarded-proto') === 'https';
    return {
      httpOnly: true,
      sameSite: (isSecure ? 'none' : 'lax') as 'none' | 'lax',
      secure: isSecure,
      path: '/api/auth',
    };
  }

  private setRefreshCookie(req: Request, res: Response, token: string): void {
    res.cookie(REFRESH_COOKIE_NAME, token, {
      ...this.cookieOptions(req),
      maxAge: this.config.refreshTokenTtlSeconds * 1000,
    });
  }

  private clearRefreshCookie(req: Request, res: Response): void {
    res.clearCookie(REFRESH_COOKIE_NAME, this.cookieOptions(req));
  }

  public register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await this.authService.register(req.body);
      res.status(201).json({ user });
    } catch (err) {
      next(err);
    }
  };

  public login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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

  public refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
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

  public logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
      await this.authService.logout(rawToken);
      this.clearRefreshCookie(req, res);
      res.status(200).json({ message: 'Logged out successfully' });
    } catch (err) {
      next(err);
    }
  };
}
