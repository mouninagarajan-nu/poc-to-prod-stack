// Postgres adapters for @nulogic/core ports. The web app's composition root is the only importer.
import { createDatabase, type DatabaseConfig } from './client';
import { DrizzleInventory } from './orders/inventory';
import { DrizzleOrderReadModel } from './orders/order-read-model';
import { DrizzleOrderRepository } from './orders/order-repository';
import { DbContext, DrizzleUnitOfWork } from './unit-of-work';

export {
  countQueries,
  createDatabase,
  queryStats,
  type Database,
  type DatabaseConfig,
  type Db,
} from './client';
export { migrate } from './migrate';
export { seed } from './seed';

export function createPostgresAdapters(config: DatabaseConfig) {
  const database = createDatabase(config);
  const ctx = new DbContext(database.db);
  return {
    database,
    uow: new DrizzleUnitOfWork(ctx),
    orders: new DrizzleOrderRepository(ctx),
    orderReadModel: new DrizzleOrderReadModel(ctx),
    inventory: new DrizzleInventory(ctx),
  };
}

export type PostgresAdapters = ReturnType<typeof createPostgresAdapters>;
