'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.createApiRouter = createApiRouter;
const express_1 = require('express');
const authRoutes_1 = require('./authRoutes');
const bookingRoutes_1 = require('./bookingRoutes');
const eventRoutes_1 = require('./eventRoutes');
const healthRoutes_1 = require('./healthRoutes');
function createApiRouter(deps) {
  const router = (0, express_1.Router)();
  router.use('/health', (0, healthRoutes_1.createHealthRouter)(deps.healthController));
  if (deps.globalRateLimiter) {
    router.use(deps.globalRateLimiter);
  }
  if (deps.authController && deps.authRateLimiter) {
    router.use(
      '/auth',
      (0, authRoutes_1.createAuthRouter)(deps.authController, deps.authRateLimiter),
    );
  }
  if (deps.eventController && deps.authenticateMiddleware) {
    router.use(
      '/events',
      (0, eventRoutes_1.createEventRouter)(
        deps.eventController,
        deps.authenticateMiddleware,
        deps.bookingController,
      ),
    );
  }
  if (deps.bookingController && deps.authenticateMiddleware) {
    router.use(
      '/bookings',
      (0, bookingRoutes_1.createBookingRouter)(deps.bookingController, deps.authenticateMiddleware),
    );
  }
  return router;
}
