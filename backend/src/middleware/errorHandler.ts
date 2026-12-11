import { ErrorRequestHandler } from 'express';
import { Logger } from 'pino';
import { ZodError } from 'zod';
import { AppError, RateLimitError } from '../errors/AppError';

interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: unknown[];
  };
}

/**
 * Central Express error handler returning a uniform error envelope.
 */
export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (err, req, res, _next) => {
    if (err instanceof RateLimitError) {
      res.setHeader('Retry-After', String(err.retryAfterSeconds));
    }

    if (err instanceof AppError) {
      const body: ErrorEnvelope = {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
      };
      res.status(err.statusCode).json(body);
      return;
    }

    if (err instanceof ZodError) {
      const details = err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
        code: issue.code,
      }));
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details,
        },
      });
      return;
    }

    logger.error(
      {
        err,
        requestId: req.requestId,
        method: req.method,
        path: req.path,
      },
      'Unhandled application error',
    );

    res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
    });
  };
}
