'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.HealthController = void 0;
async function safeProbe(probe) {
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
class HealthController {
  checkers;
  constructor(checkers) {
    this.checkers = checkers;
  }
  getHealth = async (_req, res) => {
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
exports.HealthController = HealthController;
