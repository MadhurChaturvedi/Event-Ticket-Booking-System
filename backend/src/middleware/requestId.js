'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
exports.requestIdMiddleware = requestIdMiddleware;
const node_crypto_1 = __importDefault(require('node:crypto'));
/**
 * Assigns a correlation ID per request, preserving an incoming X-Request-Id header if present.
 */
function requestIdMiddleware(req, res, next) {
  const incoming = req.header('x-request-id');
  const requestId =
    incoming && incoming.trim().length > 0 ? incoming.trim() : node_crypto_1.default.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}
