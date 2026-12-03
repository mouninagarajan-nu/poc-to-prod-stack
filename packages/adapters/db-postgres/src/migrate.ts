import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import type { Database } from './client';

/**
 * Applies pending SQL migrations. Safe to run repeatedly.
 * The folder is passed in (not derived from import.meta.url) so bundlers like Turbopack don't try to inline it.
 */
export async function migrate(database: Database, migrationsFolder: string): Promise<void> {
  // Both migrators accept any Drizzle Postgres instance at runtime; the casts only pick the driver's type.
  if (database.driver === 'pglite')
    await migratePglite(database.db as Parameters<typeof migratePglite>[0], { migrationsFolder });
  else await migratePg(database.db as Parameters<typeof migratePg>[0], { migrationsFolder });
}
