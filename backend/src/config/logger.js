import pino from 'pino';
import { env } from './environment.js';

export const logger = pino({
  level: env.isTest ? 'silent' : env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'password',
      'passwordHash',
      'refreshToken',
      'accessToken',
      'encryptedRefreshToken',
      'token',
      'secret',
      'apiKey',
    ],
    censor: '[REDACTED]',
  },
  base: {
    service: 'careersetu-backend',
    env: env.NODE_ENV,
  },
});
