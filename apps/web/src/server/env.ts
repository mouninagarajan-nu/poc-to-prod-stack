import 'server-only';
import { z } from 'zod';

// Validated once at startup: a missing variable fails loudly instead of breaking a page later.
const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_DRIVER: z.enum(['pglite', 'pg']).optional(),
  DATABASE_URL: z.string().optional(),
  /** Folder for embedded Postgres data; "memory" = throwaway (tests). */
  PGLITE_DATA_DIR: z.string().default('../../.data/pglite'),
  AUTH_ADAPTER: z.enum(['mock']).default('mock'),
  AUTH_SECRET: z.string().min(32).optional(),
  DEMO_MODE: z.enum(['true', 'false']).default('false'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  VERCEL: z.string().optional(),
});

export type Env = z.infer<typeof EnvSchema>;

let cached: Env | undefined;
export function env(): Env {
  cached ??= EnvSchema.parse(process.env);
  return cached;
}

export const isDemoAllowed = () => env().NODE_ENV !== 'production' || env().DEMO_MODE === 'true';
