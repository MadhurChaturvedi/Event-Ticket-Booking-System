import pino, { Logger } from 'pino';

export type LogLevel = 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';

/**
 * Creates a configured Pino logger instance with redaction for sensitive headers/fields.
 */
export function createLogger(level: LogLevel = 'info'): Logger {
  return pino({
    level,
    redact: {
      paths: ['req.headers.authorization', 'req.headers.cookie', 'password', 'passwordHash'],
      censor: '[REDACTED]',
    },
  });
}
