import { createDatabase } from '../client';
import { migrate } from '../migrate';
import { configFromEnv, MIGRATIONS_DIR } from './env';

const database = createDatabase(configFromEnv());
await migrate(database, MIGRATIONS_DIR);
await database.close();
process.stdout.write(`Migrations applied (${database.driver}).\n`);
