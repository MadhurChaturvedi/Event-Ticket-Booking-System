import { Router } from 'express';
import { HealthController } from '../controllers/HealthController';
import { createHealthRouter } from './healthRoutes';

export interface ApiRouterDeps {
  healthController: HealthController;
}

export function createApiRouter(deps: ApiRouterDeps): Router {
  const router = Router();
  router.use('/health', createHealthRouter(deps.healthController));
  return router;
}
