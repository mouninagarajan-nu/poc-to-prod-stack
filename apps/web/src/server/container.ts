// Composition root: the ONLY place that knows which adapters implement the core's ports.
// Swap Postgres for another database, or the mock mailer for Resend, here and nowhere else.
import 'server-only';
import path from 'node:path';
import {
  CancelOrder,
  CreateOrder,
  GetOrder,
  ListOrders,
  ListProductOptions,
  type Mailer,
} from '@nulogic/core';
import { createPostgresAdapters, migrate, queryStats, seed, type DatabaseConfig } from '@nulogic/db-postgres';
import { connection } from 'next/server';
import { v7 as uuidv7 } from 'uuid';
import { env } from './env';
import { logger } from './logger';

function databaseConfig(): DatabaseConfig {
  const e = env();
  const driver = e.DATABASE_DRIVER ?? (e.DATABASE_URL ? 'pg' : 'pglite');
  if (driver === 'pg') {
    if (!e.DATABASE_URL) throw new Error('DATABASE_URL is required when DATABASE_DRIVER=pg');
    return { driver, url: e.DATABASE_URL };
  }
  if (e.VERCEL)
    throw new Error('Embedded Postgres does not persist on Vercel. Set DATABASE_URL (e.g. a Neon database).');
  return {
    driver,
    dataDir:
      e.PGLITE_DATA_DIR === 'memory'
        ? undefined
        : path.resolve(/* turbopackIgnore: true */ process.cwd(), e.PGLITE_DATA_DIR),
  };
}

/** Demo mailer: logs instead of sending. Replace with a real adapter (Resend, SES) for production. */
const logMailer: Mailer = {
  send(message) {
    logger.info({ mail: { to: message.to, template: message.template } }, 'email (demo: not sent)');
    return Promise.resolve();
  },
};

async function build() {
  const config = databaseConfig();
  const adapters = createPostgresAdapters(config);
  if (config.driver === 'pglite') {
    // Zero-setup local dev: embedded DB migrates and seeds itself. Real databases use `pnpm db:migrate`.
    await migrate(
      adapters.database,
      path.resolve(
        /* turbopackIgnore: true */ process.cwd(),
        '../../packages/adapters/db-postgres/migrations',
      ),
    );
    await seed(adapters.database);
  }
  const shared = {
    ...adapters,
    ids: { next: () => uuidv7() },
    clock: { now: () => new Date() },
    mailer: logMailer,
  };
  return {
    listOrders: new ListOrders(adapters.orderReadModel),
    getOrder: new GetOrder(adapters.orderReadModel),
    listProductOptions: new ListProductOptions(adapters.inventory),
    createOrder: new CreateOrder(shared),
    cancelOrder: new CancelOrder(shared),
    /** Runs fn and reports how many SQL statements it issued (logged per request). */
    async withQueryCount<T>(fn: () => Promise<T>) {
      const stats = { count: 0 };
      const result = await queryStats.run(stats, fn);
      return { result, queries: stats.count };
    },
    async ping() {
      await adapters.inventory.listProducts();
    },
  };
}

export type Container = Awaited<ReturnType<typeof build>>;

// One instance per server process (kept on globalThis so dev hot-reload doesn't open a second DB).
const holder = globalThis as unknown as { __nulogicContainer?: Promise<Container> };
/**
 * Database access is request-time by default: `connection()` tells Next never to prerender a component
 * that reaches the database. To cache a read, wrap it in a "use cache" function on purpose.
 */
export async function container(): Promise<Container> {
  await connection();
  holder.__nulogicContainer ??= build().catch((error: unknown) => {
    holder.__nulogicContainer = undefined;
    throw error;
  });
  return holder.__nulogicContainer;
}
