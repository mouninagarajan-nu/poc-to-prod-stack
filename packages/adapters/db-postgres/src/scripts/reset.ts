// Drops everything and rebuilds the demo database. Refuses to run against production.
import { sql } from 'drizzle-orm';
import { createDatabase } from '../client';
import { migrate } from '../migrate';
import { seed } from '../seed';
import { configFromEnv, MIGRATIONS_DIR } from './env';

if (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production') {
  throw new Error('db:reset refuses to run in production.');
}
const database = createDatabase(configFromEnv());
// One statement per call: prepared statements can't hold several commands.
await database.db.execute(sql`drop schema if exists public cascade`);
await database.db.execute(sql`drop schema if exists drizzle cascade`);
await database.db.execute(sql`create schema public`);
await migrate(database, MIGRATIONS_DIR);
await seed(database);
await database.close();
process.stdout.write(`Database reset and seeded (${database.driver}).\n`);
