import { RequestHandler, Router } from 'express';
import { AuthController } from '../controllers/AuthController';
import { HealthController } from '../controllers/HealthController';
import { createAuthRouter } from './authRoutes';
import { createHealthRouter } from './healthRoutes';

export interface ApiRouterDeps {
  healthController: HealthController;
  authController?: AuthController;
  authRateLimiter?: RequestHandler;
  globalRateLimiter?: RequestHandler;
}

export function createApiRouter(deps: ApiRouterDeps): Router {
  const router = Router();

  router.use('/health', createHealthRouter(deps.healthController));

  if (deps.globalRateLimiter) {
    router.use(deps.globalRateLimiter);
  }

  if (deps.authController && deps.authRateLimiter) {
    router.use('/auth', createAuthRouter(deps.authController, deps.authRateLimiter));
  }

  return router;
}
