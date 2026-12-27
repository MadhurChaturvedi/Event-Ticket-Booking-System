'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.ServiceUnavailableError =
  exports.RateLimitError =
  exports.UnprocessableError =
  exports.ConflictError =
  exports.NotFoundError =
  exports.ForbiddenError =
  exports.UnauthorizedError =
  exports.ValidationError =
  exports.AppError =
    void 0;
/**
 * Base class for operational HTTP errors mapped centrally by errorHandler.
 */
class AppError extends Error {
  statusCode;
  code;
  details;
  isOperational = true;
  constructor(statusCode, code, message, details) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
exports.AppError = AppError;
class ValidationError extends AppError {
  constructor(message = 'Validation failed', details) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}
exports.ValidationError = ValidationError;
class UnauthorizedError extends AppError {
  constructor(code = 'UNAUTHORIZED', message = 'Authentication required') {
    super(401, code, message);
  }
}
exports.UnauthorizedError = UnauthorizedError;
class ForbiddenError extends AppError {
  constructor(code = 'FORBIDDEN', message = 'Insufficient permissions') {
    super(403, code, message);
  }
}
exports.ForbiddenError = ForbiddenError;
class NotFoundError extends AppError {
  constructor(code = 'NOT_FOUND', message = 'Resource not found') {
    super(404, code, message);
  }
}
exports.NotFoundError = NotFoundError;
class ConflictError extends AppError {
  constructor(code = 'CONFLICT', message = 'Resource state conflict', details) {
    super(409, code, message, details);
  }
}
exports.ConflictError = ConflictError;
class UnprocessableError extends AppError {
  constructor(code = 'UNPROCESSABLE_ENTITY', message = 'Business rule violation') {
    super(422, code, message);
  }
}
exports.UnprocessableError = UnprocessableError;
class RateLimitError extends AppError {
  retryAfterSeconds;
  constructor(message = 'Too many requests', retryAfterSeconds = 60) {
    super(429, 'RATE_LIMITED', message);
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
exports.RateLimitError = RateLimitError;
class ServiceUnavailableError extends AppError {
  constructor(code = 'SERVICE_UNAVAILABLE', message = 'Required service unavailable') {
    super(503, code, message);
  }
}
exports.ServiceUnavailableError = ServiceUnavailableError;
