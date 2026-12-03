import { defineConfig } from 'drizzle-kit';

// `pnpm db:generate` diffs src/schema against the last migration and writes a new SQL file. Review it, commit it.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/index.ts',
  out: './migrations',
  strict: true,
});
