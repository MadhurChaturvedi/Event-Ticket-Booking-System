import { Request, Response } from 'express';

export interface HealthCheckers {
  checkMongo: () => Promise<boolean>;
  checkRedis: () => Promise<boolean>;
}

async function safeProbe(probe: () => Promise<boolean>): Promise<'up' | 'down'> {
  try {
    const ok = await probe();
    return ok ? 'up' : 'down';
  } catch {
    return 'down';
  }
}

/**
 * HTTP controller for health probes checking MongoDB and Redis connectivity.
 */
export class HealthController {
  constructor(private readonly checkers: HealthCheckers) {}

  public getHealth = async (_req: Request, res: Response): Promise<void> => {
    const [mongo, redis] = await Promise.all([
      safeProbe(this.checkers.checkMongo),
      safeProbe(this.checkers.checkRedis),
    ]);

    const allHealthy = mongo === 'up' && redis === 'up';
    const statusCode = allHealthy ? 200 : 503;

    res.status(statusCode).json({
      status: allHealthy ? 'ok' : 'degraded',
      checks: { mongo, redis },
      timestamp: new Date().toISOString(),
    });
  };
}
