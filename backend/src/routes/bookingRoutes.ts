import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/BookingController';
import { validate } from '../middleware/validate';
import { bookingIdParamsSchema } from '../schemas/bookingSchemas';

export function createBookingRouter(
  controller: BookingController,
  authenticateMiddleware: RequestHandler,
): Router {
  const router = Router();

  router.use(authenticateMiddleware);

  router.get('/me', controller.myBookings);
  router.post('/:id/cancel', validate({ params: bookingIdParamsSchema }), controller.cancel);

  return router;
}
