'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.createEventRouter = createEventRouter;
const express_1 = require('express');
const authorize_1 = require('../middleware/authorize');
const validate_1 = require('../middleware/validate');
const bookingSchemas_1 = require('../schemas/bookingSchemas');
const eventSchemas_1 = require('../schemas/eventSchemas');
function createEventRouter(controller, authenticateMiddleware, bookingController) {
  const router = (0, express_1.Router)();
  router.use(authenticateMiddleware);
  router.get(
    '/',
    (0, validate_1.validate)({ query: eventSchemas_1.listEventsQuerySchema }),
    controller.listUpcoming,
  );
  router.get(
    '/search',
    (0, validate_1.validate)({ query: eventSchemas_1.searchEventsQuerySchema }),
    controller.search,
  );
  router.post(
    '/',
    (0, authorize_1.authorize)('admin'),
    (0, validate_1.validate)({ body: eventSchemas_1.createEventSchema }),
    controller.create,
  );
  router.put(
    '/:id',
    (0, authorize_1.authorize)('admin'),
    (0, validate_1.validate)({
      params: eventSchemas_1.eventIdParamsSchema,
      body: eventSchemas_1.updateEventSchema,
    }),
    controller.update,
  );
  router.delete(
    '/:id',
    (0, authorize_1.authorize)('admin'),
    (0, validate_1.validate)({ params: eventSchemas_1.eventIdParamsSchema }),
    controller.remove,
  );
  if (bookingController) {
    router.post(
      '/:id/book',
      (0, validate_1.validate)({
        params: eventSchemas_1.eventIdParamsSchema,
        body: bookingSchemas_1.bookTicketsSchema,
      }),
      bookingController.book,
    );
    router.post(
      '/:id/add-seats',
      (0, authorize_1.authorize)('admin'),
      (0, validate_1.validate)({
        params: eventSchemas_1.eventIdParamsSchema,
        body: bookingSchemas_1.addSeatsSchema,
      }),
      bookingController.addSeats,
    );
  }
  return router;
}
