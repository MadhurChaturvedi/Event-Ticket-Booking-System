'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.errorHandler = errorHandler;
const zod_1 = require('zod');
const AppError_1 = require('../errors/AppError');
/**
 * Central Express error handler returning a uniform error envelope.
 */
function errorHandler(logger) {
  return (err, req, res, _next) => {
    if (err instanceof AppError_1.RateLimitError) {
      res.setHeader('Retry-After', String(err.retryAfterSeconds));
    }
    if (err instanceof AppError_1.AppError) {
      const body = {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
      };
      res.status(err.statusCode).json(body);
      return;
    }
    if (err instanceof zod_1.ZodError) {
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
    if (
      typeof err === 'object' &&
      err !== null &&
      'type' in err &&
      err.type === 'entity.too.large'
    ) {
      res.status(413).json({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Request payload exceeds the 16kb size limit',
        },
      });
      return;
    }
    if (err instanceof SyntaxError && 'type' in err && err.type === 'entity.parse.failed') {
      res.status(400).json({
        error: {
          code: 'INVALID_JSON',
          message: 'Malformed JSON request body',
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
