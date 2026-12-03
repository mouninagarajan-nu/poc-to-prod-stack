# NULogic POC-to-Prod Stack

A Next.js template for client demos that are **production-architected from the first commit**.
The code a client sees in the demo is the code that goes live, so there's no 4-week rewrite.

The sample app is a small order system: personas, roles, a multi-row form with server-side
stock rules, and cancellation. Copy its patterns for your own features.

## Quick start (no database or accounts needed)

Requires Node 26 (`nvm use`) and pnpm via Corepack (`corepack enable`).

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000, click **Try the demo**, and pick a persona. An embedded Postgres
(PGlite) creates, migrates and seeds itself in `.data/`. Run `pnpm db:reset` to start over.

## Layout

```
apps/web                      Next.js 16 app: pages, Server Actions, auth, composition root
packages/contracts            Zod schemas, DTOs, error catalog, permissions (shared by client and server)
packages/core                 Business rules and use cases. Pure TypeScript: no Next, no SQL
packages/adapters/db-postgres Drizzle schema, migrations, repositories and read models (Postgres)
packages/ui                   Theme tokens and shadcn-style components
packages/config               Shared TypeScript and ESLint rules (architecture boundaries live here)
docs/ENGINEERING_STANDARDS.md The why behind every rule
```

Dependencies point inward: `web → core ← adapters`. ESLint fails the build if `core` imports a
framework or a database, or if a page imports an adapter directly.

## Commands

| Command                                    | What it does                                                                |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| `pnpm dev`                                 | Run the app locally                                                         |
| `pnpm check`                               | Typecheck + lint + all tests + theme contrast (run before every PR)         |
| `pnpm build`                               | Production build                                                            |
| `pnpm e2e`                                 | Browser tests on phone and desktop sizes (run `pnpm build` first)           |
| `pnpm db:generate`                         | Create a migration after editing `packages/adapters/db-postgres/src/schema` |
| `pnpm db:migrate` / `db:seed` / `db:reset` | Apply migrations / add demo data / wipe and rebuild (never in production)   |
| `pnpm theme:check`                         | WCAG contrast for every theme in light and dark mode                        |
| `pnpm versions:check`                      | Fails if any dependency is a major version behind                           |

## Deploy a demo to Vercel

1. Create a free Neon Postgres database and copy its connection string.
2. Import the repo in Vercel (a Pro team; Hobby doesn't allow commercial use). Set **Root Directory** to `apps/web`.
3. Add environment variables:
   - `DATABASE_URL`: the Neon connection string
   - `AUTH_SECRET`: generate with `openssl rand -base64 32`
   - `DEMO_MODE=true`: enables persona sign-in on this deployment only
   - `NEXT_PUBLIC_THEME`: optional, e.g. `nulogic`, `midnight-gold`, or a client theme
4. Deploy. `apps/web/vercel.json` runs migrations before every build. Seed once from your machine with
   `DATABASE_URL=… pnpm db:seed`.

## Theme for a client

Copy `packages/ui/src/theme/themes/example-midnight-gold.css`, change the 13 base colors, import it in
`packages/ui/src/theme/tokens.css`, run `pnpm theme:check`, and set `NEXT_PUBLIC_THEME`. Every
other token derives from those 13.

## Demo → production

See §13 of the [engineering standards](docs/ENGINEERING_STANDARDS.md). In short: swap mock auth for a
real provider (`apps/web/src/server/auth`), swap the log mailer for a real one (`apps/web/src/server/container.ts`),
unset `DEMO_MODE`, and point `DATABASE_URL` at the production database. The business code doesn't change.

## Staying current

Renovate opens weekly update PRs, and patch and minor updates merge automatically once CI passes. A weekly
workflow (`.github/workflows/freshness.yml`) opens an issue if anything falls a major version behind.
New versions are installed only after they are 3 days old, which guards against supply-chain attacks.
