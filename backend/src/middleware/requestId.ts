import crypto from 'node:crypto';
import { NextFunction, Request, Response } from 'express';

/**
 * Assigns a correlation ID per request, preserving an incoming X-Request-Id header if present.
 */
export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header('x-request-id');
  const requestId = incoming && incoming.trim().length > 0 ? incoming.trim() : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}
