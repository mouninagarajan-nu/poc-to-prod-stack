import { createDatabase } from '../client';
import { migrate } from '../migrate';
import { seed } from '../seed';
import { configFromEnv, MIGRATIONS_DIR } from './env';

const database = createDatabase(configFromEnv());
await migrate(database, MIGRATIONS_DIR);
await seed(database);
await database.close();
process.stdout.write(`Demo data seeded (${database.driver}).\n`);
