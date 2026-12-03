// Reads DATABASE_DRIVER / DATABASE_URL for the CLI scripts (same variables the web app uses).
import path from 'node:path';
import type { DatabaseConfig } from '../client';

export const MIGRATIONS_DIR = path.resolve(import.meta.dirname, '../../migrations');

export function configFromEnv(): DatabaseConfig {
  const driver = process.env.DATABASE_DRIVER ?? (process.env.DATABASE_URL ? 'pg' : 'pglite');
  if (driver === 'pglite') return { driver, dataDir: process.env.PGLITE_DATA_DIR ?? '../../../.data/pglite' };
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required when DATABASE_DRIVER=pg');
  return { driver: 'pg', url };
}
