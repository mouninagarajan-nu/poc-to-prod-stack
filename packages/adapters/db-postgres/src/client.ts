// Creates the Drizzle client for the configured driver. Same schema and queries for both.
//   pglite → embedded Postgres (WASM). Zero setup for local dev and tests. Not for serverless.
//   pg     → node-postgres pool. Neon, RDS, Supabase, docker-compose.
import { AsyncLocalStorage } from 'node:async_hooks';
import { PGlite } from '@electric-sql/pglite';
import type { ExtractTablesWithRelations } from 'drizzle-orm';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import type { PgDatabase, PgQueryResultHKT, PgTransaction } from 'drizzle-orm/pg-core';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { Pool } from 'pg';
import * as schema from './schema';

export type Schema = typeof schema;
export type Db = PgDatabase<PgQueryResultHKT, Schema>;
export type Tx = PgTransaction<PgQueryResultHKT, Schema, ExtractTablesWithRelations<Schema>>;
export type Executor = Db | Tx;

export type DatabaseConfig =
  | { driver: 'pglite'; dataDir?: string | undefined } // undefined = in-memory
  | { driver: 'pg'; url: string; maxConnections?: number };

/** Per-request query counter. The web app wraps each request; tests use countQueries(). */
export const queryStats = new AsyncLocalStorage<{ count: number }>();
const logger = {
  logQuery() {
    const stats = queryStats.getStore();
    if (stats) stats.count++;
  },
};

export type Database = { db: Db; close(): Promise<void>; driver: DatabaseConfig['driver'] };

export function createDatabase(config: DatabaseConfig): Database {
  if (config.driver === 'pglite') {
    const client = new PGlite(config.dataDir);
    return { db: drizzlePglite({ client, schema, logger }), close: () => client.close(), driver: 'pglite' };
  }
  // Serverless-friendly defaults: few connections per instance, fail fast instead of hanging.
  const pool = new Pool({
    connectionString: config.url,
    max: config.maxConnections ?? 5,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 10_000,
  });
  return { db: drizzlePg({ client: pool, schema, logger }), close: () => pool.end(), driver: 'pg' };
}

/** Counts the SQL statements fn runs. Await inside: Drizzle queries are lazy and run on await. */
export async function countQueries<T>(fn: () => Promise<T>): Promise<{ result: T; queries: number }> {
  const stats = { count: 0 };
  const result = await queryStats.run(stats, async () => await fn());
  return { result, queries: stats.count };
}
