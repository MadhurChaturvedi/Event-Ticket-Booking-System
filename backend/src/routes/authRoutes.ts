import { RequestHandler, Router } from 'express';
import { AuthController } from '../controllers/AuthController';
import { validate } from '../middleware/validate';
import { loginSchema, registerSchema } from '../schemas/authSchemas';

export function createAuthRouter(
  controller: AuthController,
  authRateLimiter: RequestHandler,
): Router {
  const router = Router();

  router.post(
    '/register',
    authRateLimiter,
    validate({ body: registerSchema }),
    controller.register,
  );
  router.post('/login', authRateLimiter, validate({ body: loginSchema }), controller.login);
  router.post('/refresh', controller.refresh);
  router.post('/logout', controller.logout);

  return router;
}
