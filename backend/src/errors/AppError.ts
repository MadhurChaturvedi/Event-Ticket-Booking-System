export interface ErrorDetail {
  path?: string;
  message: string;
  code?: string;
  [key: string]: unknown;
}

/**
 * Base class for operational HTTP errors mapped centrally by errorHandler.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown[];
  public readonly isOperational: boolean = true;

  constructor(statusCode: number, code: string, message: string, details?: unknown[]) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details?: unknown[]) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(code = 'UNAUTHORIZED', message = 'Authentication required') {
    super(401, code, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(code = 'FORBIDDEN', message = 'Insufficient permissions') {
    super(403, code, message);
  }
}

export class NotFoundError extends AppError {
  constructor(code = 'NOT_FOUND', message = 'Resource not found') {
    super(404, code, message);
  }
}

export class ConflictError extends AppError {
  constructor(code = 'CONFLICT', message = 'Resource state conflict', details?: unknown[]) {
    super(409, code, message, details);
  }
}

export class UnprocessableError extends AppError {
  constructor(code = 'UNPROCESSABLE_ENTITY', message = 'Business rule violation') {
    super(422, code, message);
  }
}

export class RateLimitError extends AppError {
  public readonly retryAfterSeconds: number;

  constructor(message = 'Too many requests', retryAfterSeconds = 60) {
    super(429, 'RATE_LIMITED', message);
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(code = 'SERVICE_UNAVAILABLE', message = 'Required service unavailable') {
    super(503, code, message);
  }
}
