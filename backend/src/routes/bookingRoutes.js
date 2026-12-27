'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.createBookingRouter = createBookingRouter;
const express_1 = require('express');
const validate_1 = require('../middleware/validate');
const bookingSchemas_1 = require('../schemas/bookingSchemas');
function createBookingRouter(controller, authenticateMiddleware) {
  const router = (0, express_1.Router)();
  router.use(authenticateMiddleware);
  router.get('/me', controller.myBookings);
  router.post(
    '/:id/cancel',
    (0, validate_1.validate)({ params: bookingSchemas_1.bookingIdParamsSchema }),
    controller.cancel,
  );
  return router;
}
