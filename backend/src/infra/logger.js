'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
exports.createLogger = createLogger;
const pino_1 = __importDefault(require('pino'));
/**
 * Creates a configured Pino logger instance with redaction for sensitive headers/fields.
 */
function createLogger(level = 'info') {
  return (0, pino_1.default)({
    level,
    redact: {
      paths: ['req.headers.authorization', 'req.headers.cookie', 'password', 'passwordHash'],
      censor: '[REDACTED]',
    },
  });
}
