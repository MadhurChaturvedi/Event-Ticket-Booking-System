import { RequestHandler, Router } from 'express';
import { AuthController } from '../controllers/AuthController';
import { BookingController } from '../controllers/BookingController';
import { EventController } from '../controllers/EventController';
import { HealthController } from '../controllers/HealthController';
import { createAuthRouter } from './authRoutes';
import { createBookingRouter } from './bookingRoutes';
import { createEventRouter } from './eventRoutes';
import { createHealthRouter } from './healthRoutes';

export interface ApiRouterDeps {
  healthController: HealthController;
  authController?: AuthController;
  eventController?: EventController;
  bookingController?: BookingController;
  authenticateMiddleware?: RequestHandler;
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

  if (deps.eventController && deps.authenticateMiddleware) {
    router.use(
      '/events',
      createEventRouter(deps.eventController, deps.authenticateMiddleware, deps.bookingController),
    );
  }

  if (deps.bookingController && deps.authenticateMiddleware) {
    router.use(
      '/bookings',
      createBookingRouter(deps.bookingController, deps.authenticateMiddleware),
    );
  }

  return router;
}
