# Working in this repo (for Claude and other AI assistants)

This is a production-architected Next.js template. Demos built here go to production, so follow
these rules even for a "quick demo". Full reasoning: `docs/ENGINEERING_STANDARDS.md`.

## Environment

- Node 26, pnpm 12 (`corepack enable`). Run `pnpm dev`. The local DB is embedded and seeds itself.
- Before saying work is done: `pnpm check`, then `pnpm build && pnpm e2e` if you touched UI or flows.

## Where code goes (copy the Orders feature)

| You need…                                    | Put it in                                                                        |
| -------------------------------------------- | -------------------------------------------------------------------------------- |
| Input schema, DTO, error message, permission | `packages/contracts/src`                                                         |
| Business rule (entity, policy)               | `packages/core/src/<feature>/domain` / `application/*-policies.ts`               |
| Use case (one per user intent)               | `packages/core/src/<feature>/application`                                        |
| Port the use case needs                      | `packages/core/src/<feature>/ports`                                              |
| SQL (tables, repositories, read models)      | `packages/adapters/db-postgres/src` (then `pnpm db:generate`)                    |
| Wiring a new use case                        | `apps/web/src/server/container.ts` (the only place adapters are imported)        |
| Server Action                                | `apps/web/src/features/<feature>/actions.ts` using `defineAction`                |
| Page                                         | `apps/web/src/app/(app)/...`. Do data work inside a `<Suspense>` child component |
| Feature UI                                   | `apps/web/src/features/<feature>/components`                                     |
| Reusable UI                                  | `packages/ui/src/components`                                                     |

## Rules that fail the build (ESLint, tests)

- `core` imports no framework, database, `Date`/`Math.random`/`randomUUID` (use the Clock / IdGenerator ports).
- Pages and components never import `@nulogic/db-postgres`; they call use cases via `container()`.
- Check permissions (`actor.can('order:create')`), never role names.
- No file over 300 lines and no function over 150 lines. Split them.
- No `console`, no `any`, no `await` inside loops.
- Colors only from theme tokens (`bg-surface`, `text-danger-ink`). Tailwind's default palette is removed.

## Rules reviewers check

- **Performance:** a read use case runs **1 query**, a write runs at most 3. Integration tests assert this with `countQueries`.
  Use set-based SQL (one `UPDATE … FROM (VALUES …)`), not loops. List pages use keyset pagination.
- **Errors:** use cases return `err(new BusinessRuleViolation(code, params, field))`. Add the message to
  `ERROR_MESSAGES`. Field paths match the form (`items.2.quantity`), so the error renders under that input.
  Never show raw error text to users.
- **Auth:** every use case takes `actor` first. Out-of-scope records return NotFound, not Forbidden.
- **Forms:** use `useActionForm` + `Field`. Validate with the same Zod schema on the client and the server.
- **Mobile first:** design at 375px wide, then add `sm:`/`md:` styles. Touch targets are 44px or larger.
- **Data:** synthetic only (`example.test` emails). Never commit secrets; use `.env.local` and `[REDACTED]` in docs.
- **Versions:** use the latest stable releases. Never use canary/RC versions. Don't pin anything below the latest major
  without an entry in `versions-policy.json`.

## Adding a feature checklist

1. Schemas and messages in contracts → 2. domain + use case + ports in core, with unit tests →
2. adapter + migration + integration test with query counts → 4. wire it in the container →
3. action + page + components → 6. E2E for the main flow → 7. `pnpm check`.
