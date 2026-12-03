import 'server-only';
import pino from 'pino';

// Structured JSON logs. Vercel / CloudWatch / Datadog all parse these. Never log secrets or full payloads.
export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  base: { service: 'web' },
  redact: {
    paths: ['*.password', '*.token', '*.secret', '*.authorization', '*.cookie'],
    censor: '[REDACTED]',
  },
});
