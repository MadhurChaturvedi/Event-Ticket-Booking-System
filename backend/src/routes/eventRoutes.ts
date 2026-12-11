import { RequestHandler, Router } from 'express';
import { EventController } from '../controllers/EventController';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import {
  createEventSchema,
  eventIdParamsSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../schemas/eventSchemas';

export function createEventRouter(
  controller: EventController,
  authenticateMiddleware: RequestHandler,
): Router {
  const router = Router();

  router.use(authenticateMiddleware);

  router.get('/', validate({ query: listEventsQuerySchema }), controller.listUpcoming);
  router.get('/search', validate({ query: searchEventsQuerySchema }), controller.search);
  router.post('/', authorize('admin'), validate({ body: createEventSchema }), controller.create);
  router.put(
    '/:id',
    authorize('admin'),
    validate({ params: eventIdParamsSchema, body: updateEventSchema }),
    controller.update,
  );
  router.delete(
    '/:id',
    authorize('admin'),
    validate({ params: eventIdParamsSchema }),
    controller.remove,
  );

  return router;
}
