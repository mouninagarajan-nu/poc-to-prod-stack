# NULogic POC-to-Prod Stack: Engineering Standards

> **Status:** DRAFT v2. Every decision has an ID (`D-xx`). Review it, then mark it **LOCKED** or tell us what to change.
> Once locked, these rules go into `CLAUDE.md`, the lint config and CI, so nobody (human or AI) can break them.
>
> **Scope of v2:** code only. Cloud hosting and infrastructure are **out of scope for now**.
> Demos deploy to **Vercel** (Pro team: Hobby is non-commercial only, see 14.5). The code stays **hosting-agnostic** so we can move to any cloud later without changes.

---

## 0. The core idea

A POC built on this stack **is the first version of the production app**. It is not something we throw away.
The only differences between POC and Prod are **config and adapters**. Code structure stays the same.

| | POC (demo) | Production (later) |
|---|---|---|
| Code structure | Same | Same |
| Business logic | Same | Same |
| Auth | Mock adapter (fake users) | Real auth adapter (decided later) |
| Email, payments, LLM, storage | Mock adapters | Real adapters |
| Database | Postgres (local Docker / free managed tier) | Postgres (managed, sized for load) |
| Hosting | Vercel Pro team (demo previews) | Decided later. The code doesn't care |

**Five principles**
1. **Business logic never imports a framework, DB, SDK or hosting platform.** It only talks to interfaces (ports).
2. **One screen = one query** on the read path. No N+1 and no chained DB calls.
3. **Server first.** Render on the server and send minimal JavaScript to the browser.
4. **Small, boring, explicit.** Small files, plain functions, no clever abstractions.
5. **Rules are enforced by tools, not by reviews.** If a rule matters, lint or CI blocks it.

---

## 1. High-level design (HLD)

### D-01: A modular monolith in a monorepo

One deployable Next.js app, with business logic in **separate packages**. Next.js is only the delivery layer (UI + HTTP).

```
nulogic-poc-stack/
├── apps/
│   └── web/                      # Next.js: UI, route handlers, server actions (THIN)
├── packages/
│   ├── core/                     # Domain + use cases. Pure TypeScript. ZERO framework imports.
│   │   └── src/<feature>/
│   │       ├── domain/           # Entities, value objects, business rules
│   │       ├── application/      # Use cases (commands + queries)
│   │       └── ports/            # Interfaces: repositories, read models, external services
│   ├── adapters/                 # Implementations of ports
│   │   ├── db-postgres/          # Drizzle repositories + read models (ALL SQL lives here)
│   │   ├── auth-mock/
│   │   ├── email-mock/
│   │   └── ...                   # Real adapters added when needed
│   ├── ui/                       # Shared shadcn/ui components + NULogic theme
│   ├── contracts/                # Zod schemas shared by UI forms + server validation
│   └── config/                   # tsconfig, eslint, tailwind presets, env schema
└── docker-compose.yml            # Local Postgres only
```

**Why this fixes the Collective LLMs problem:** the frontend and backend are already separated by package boundaries.
If we later need a standalone API (mobile app, partners), we add `apps/api` that **reuses `packages/core` unchanged**.

```
 Browser ──► Next.js (apps/web) ──► Use case (packages/core) ──► Port ──► Adapter ──► Postgres / Email / Auth / LLM
             thin: validate,        business rules only          interface  swappable
             authN, call use case
```

### D-02: Dependency rule

Arrows point **inward only**:

```
apps/web  ──►  packages/adapters  ──►  packages/core
   └──────────────────────────────────►  packages/core
packages/core  ──►  packages/contracts (shared types: errors, permissions, DTO schemas) + zod
```

- `core` must never import `next`, `react`, `drizzle`, `pg`, vendor SDKs or `@vercel/*`.
- `apps/web` must never import `drizzle` or the DB directly. It calls use cases only.
- A **composition root** (`apps/web/src/server/container.ts`) wires the adapters to the ports from env config. This is the only place that knows which adapter is active.

### D-03: Hosting-agnostic code
- The app must run with plain `next build && next start` on any Node.js host.
- **Node.js runtime only.** No Edge runtime, because it limits DB drivers and libraries.
- Platform-specific helpers (e.g. `@vercel/functions`) are allowed **only in the composition root or an adapter**, never in `core` or UI code.
- Config comes only from **environment variables**, validated at startup.
- A `Dockerfile` is kept in the repo so that moving off Vercel later is a deploy change, not a code change.

---

## 2. Tech stack and versions

### 2.1 Version matrix ✅ verified (3 Dec 2026)
Checked against the npm registry, nodejs.org, Vercel and Neon docs. A smoke-test app (Next 16.5 + React 19.3 + Tailwind 4.3 + our theme tokens + RHF/Zod form) **builds, lints, type-checks and passes a Vitest component test** with these versions.

**Runtime and tooling**
| Tool | Version | Notes |
|---|---|---|
| **Node.js** | **26.x LTS** ("Lithium") | Current Active LTS. **Default on Vercel** for new projects. Node 24 is maintenance LTS. Pin with `engines.node: "26.x"` + `.nvmrc` |
| **pnpm** | **12.26.0** | Pinned via `"packageManager": "pnpm@12.26.0"` (Corepack) |
| **Turborepo** | 2.11.x | |
| **TypeScript** | **6.0.3** (pinned `~6.0.3`: typescript-eslint supports `<6.1`) | ⚠️ TS **7.0** (the Go-native compiler) builds Next fine, but **crashes the ESLint TypeScript plugins** (`typescript-eslint` supports `<6.1`). Upgrade once typescript-eslint supports TS 7 |
| **PostgreSQL** | **18** | Neon's default for new projects (19 is opt-in, too new). Local Docker: `postgres:18`. PG 18 has native `uuidv7()` |

**App**
| Package | Version | Package | Version |
|---|---|---|---|
| `next` | **16.5.0** | `react` / `react-dom` | **19.3.1** |
| `tailwindcss` / `@tailwindcss/postcss` | 4.3.5 | `shadcn` (CLI) | 4.24.0 |
| `radix-ui` | 1.8.1 | `lucide-react` | 1.87.0 |
| `class-variance-authority` | 0.7.1 | `clsx` / `tailwind-merge` | 2.1.1 / 3.7.3 |
| `tw-animate-css` | 1.4.0 | `sonner` | 2.0.8 |
| `next-themes` | 0.4.6 | `nuqs` | 2.10.3 |
| `react-hook-form` / `@hookform/resolvers` | 7.92.0 / 7.0.10 | `zod` | 4.6.7 |
| `@tanstack/react-query` | 5.108.4 | `@tanstack/react-virtual` | 3.14.31 |
| `zustand` | 5.1.0 | `next-intl` (when needed) | 4.16.3 |
| `babel-plugin-react-compiler` | 1.0.0 | `server-only` / `client-only` | 0.0.1 |
| `isomorphic-dompurify` | 4.9.0 | `@t3-oss/env-nextjs` (env validation) | 0.13.11 |

**Backend and data**
| Package | Version | Package | Version |
|---|---|---|---|
| `drizzle-orm` | **0.45.4** (stable; 1.0 is RC) | `drizzle-kit` | 0.31.11 |
| `pg` / `@types/pg` | 8.23.1 | `@electric-sql/pglite` (tests) | 0.6.1 |
| `better-auth` | 1.7.29 | `uuid` (v7) | 14.0.3 |
| `pino` / `pino-pretty` | 10.4.0 / 13.2.0 | `zod-openapi` | 6.0.3 |
| `@vercel/functions` (adapter only) | 3.12.1 | `@vercel/otel` / `@opentelemetry/api` | 2.3.0 / 1.10.0 |
| `@faker-js/faker` (seed) | 10.6.0 | `culori` (theme generator) | 4.0.2 |

**Quality and testing**
| Package | Version | Package | Version |
|---|---|---|---|
| `eslint` | **10.16.0** | `eslint-config-next` | 16.5.0 |
| `typescript-eslint` | 8.74.0 | `eslint-plugin-boundaries` | 7.4.5 |
| `dependency-cruiser` | 18.9.0 | `knip` (unused code/deps) | 6.50.0 |
| `prettier` / `prettier-plugin-tailwindcss` | 3.10.2 / 0.8.1 | `husky` / `lint-staged` | 9.1.7 / 17.6.3 |
| `vitest` / `@vitest/coverage-v8` | 5.1.2 | `vite` / `@vitejs/plugin-react` | 8.4.1 / 6.3.1 |
| `@testing-library/react` / `user-event` / `jest-dom` | 16.3.3 / 14.6.14 / 8.0.0 | `jsdom` | 31.0.1 |
| `@playwright/test` / `@axe-core/playwright` | 1.65.2 / 4.14.1 | `msw` (mock external APIs) | 3.0.8 |
| `testcontainers` / `@testcontainers/postgresql` | 12.2.2 | `@lhci/cli` (Lighthouse CI) | 0.16.1 |
| `tsx` (scripts) | 4.23.15 | `@types/node` | 26.x (match Node) |

### 2.2 Compatibility notes found while verifying
| Finding | What we do |
|---|---|
| TypeScript 7 breaks `typescript-eslint` / `eslint-config-next` (peer `<6.1`, crashes at load) | Pin **TS 6.0.3**. Renovate opens the TS 7 upgrade PR when the plugins support it |
| ESLint 10: `eslint-plugin-jsx-a11y`, `-react`, `-import` (inside `eslint-config-next`) still declare peer `eslint ≤ 9` | **Verified working**: a11y and Next rules fire correctly under ESLint 10. We silence the peer warning with `pnpm.peerDependencyRules.allowedVersions` |
| Next 16 removed `next lint`, and `next build` no longer lints | Lint runs as its own step (`eslint .`) in pre-commit + CI |
| Next 16 renamed `middleware.ts` → **`proxy.ts`** | Used for the optimistic auth redirect only |
| Next 16 config used: `reactCompiler: true`, `typedRoutes: true`, `cacheComponents: true` | ✅ Builds with all three on |
| Next auto-adds `allowJs` and `esModuleInterop` to `tsconfig.json` on first build | Committed in the template so builds don't rewrite it |
| **Node 26 `fetch` negotiates HTTP/2**, where `response.statusText` is empty | The HTTP adapter base uses `response.status` only. Never compare `statusText` |
| Vitest 5, MSW 3 and zod-openapi 6 require Node ≥ 22.12 | Node 26 satisfies all of them |
| Pre-release "latest" tags exist (Drizzle 1.0 RC, Prisma 8 RC) | **The template never ships release candidates.** Stable only |

### 2.3 Staying current: version policy and automation (D-29)

**Goal:** a year from now (and every year after), the template and every app built from it are still on current, supported versions, without anyone remembering to check.

#### Five layers, each verified
| # | Layer | What it does | File |
|---|---|---|---|
| 1 | **Renovate** (weekly) | Opens update PRs. **Patch/minor auto-merge when CI is green.** Majors get their own labelled PR. Security fixes come immediately. Lockfile refreshed weekly. Related packages move together (Next + React + eslint-config-next, Drizzle orm + kit, Tailwind, testing…) | `renovate.json` ✅ passes `renovate-config-validator` |
| 2 | **Release-age guard** | pnpm refuses any version **younger than 3 days** (incl. transitive), and Renovate waits 3 days too. Broken or malicious releases are usually pulled within hours | `pnpm-workspace.yaml` ✅ verified on pnpm 12.26 (blocked a 2-hour-old Next canary + its transitive `@next/swc`) |
| 3 | **Freshness check** (weekly CI + on demand) | **Fails** if any package is a **major behind**, a pre-release is in use, **Node isn't the Active LTS** or is < 90 days from end-of-life, or a documented exception has **passed its review date**. Opens a GitHub issue on failure | `scripts/versions-check.mjs` + `versions-policy.json` ✅ tested pass + fail paths |
| 4 | **Latest canary** (weekly CI) | Upgrades **everything** to latest in a throwaway CI run and runs typecheck + lint + tests + build. We find breakage **before** Renovate's major PRs arrive | `.github/workflows/freshness.yml` |
| 5 | **CI quality gate** | Auto-merge is only safe because CI is strong: typecheck, lint, unit, PGlite adapter tests, Playwright E2E, theme contrast, Lighthouse, build | Main CI workflow |

#### Exceptions must expire
Blocking a major is allowed **only** in `versions-policy.json`, with a reason and a `reviewBy` date:
```json
"typescript": { "allowedMajor": 6, "reason": "typescript-eslint supports <6.1; TS 7 crashes ESLint", "reviewBy": "2027-03-01" }
```
After `reviewBy`, the freshness check **fails again**, so nothing stays pinned and forgotten.

#### Rules
| Thing | Rule |
|---|---|
| Patch / minor | Merged automatically within ~1 week of release (after the 3-day age guard) |
| Majors | Adopted within **90 days**, or documented in `versions-policy.json` with a review date |
| `0.x` packages (e.g. Drizzle) | Minors are reviewed by a human (pre-1.0 minors can break) |
| Pre-releases (RC/beta/canary) | Never |
| **Node.js** | Always the **Active LTS**. New LTS lines go active each October, and we move by the next quarter. `.nvmrc`, `engines`, `@types/node` and CI move together |
| **PostgreSQL** | Follow Neon's default major. Approved manually (major upgrades need a new Neon project + migration) |
| TypeScript | Majors need approval (they must be supported by typescript-eslint first) |

#### Monthly upgrade review (30 minutes)
1. Open Renovate's **Dependency Dashboard** issue → approve or schedule pending majors.
2. Read any `deps-canary` / `stack-freshness` issues.
3. For each major: read the release notes, run the official codemod (`npx @next/codemod@latest upgrade` for Next.js), fix, and merge.
4. Update `versions-policy.json` exceptions.
5. Refresh **section 2.1** of this document with `node scripts/versions-check.mjs`.

*(Optional: a scheduled Claude Code task can run this review monthly: try each pending major on a branch, run the suite, and open a PR with a summary.)*

#### Apps created from the template (POCs → production)
A copied template stops receiving updates the moment it's copied. To prevent drift:
| Mechanism | How |
|---|---|
| **Every app inherits the automation** | `renovate.json`, `pnpm-workspace.yaml`, `versions-policy.json`, `versions-check.mjs` and the freshness workflow are part of the template, so each app updates itself |
| **Shared configs as versioned packages** (private GitHub Packages) | `@nulogic/eslint-config`, `@nulogic/tsconfig`, `@nulogic/ui` (theme + components), `@nulogic/renovate-config` (shared preset). Fixing a rule once reaches every app as a normal dependency update |
| **Reusable CI workflows** | Apps call `nulogic/.github/.github/workflows/ci.yml@v1` instead of copying CI, so CI improvements reach every app |
| **Template version stamp** | Each app records `.nulogic/template.json` (`{ "templateVersion": "1.4.0" }`). Template releases come with upgrade notes for the structural changes that packages can't carry |

#### Make upgrades cheap (why the architecture helps)
- **Hexagonal boundaries contain upgrades.** Drizzle 1.0 touches only `adapters/db-postgres`. A new auth library touches one adapter.
- **Few dependencies.** `knip` flags unused ones, and every new dependency needs a reason.
- **No reaching into library internals** (deep imports, private APIs). They break on minors.
- **shadcn components are our code.** We re-sync them deliberately (re-add in a branch, review the diff) rather than letting them drift unnoticed.

| ID | Area | Choice | Why |
|---|---|---|---|
| D-04 | Monorepo | **pnpm 12 workspaces + Turborepo** | Fast, cached builds, enforces package boundaries |
| D-05 | Language | **TypeScript 6.0 (strict)** everywhere on **Node 26 LTS** | One language, end-to-end types |
| D-06 | Framework | **Next.js 16.5 (App Router)** + React 19.3 + React Compiler | RSC, server actions, streaming, flexible rendering |
| D-07 | UI | **shadcn/ui + Tailwind CSS v4** | We own the component code, accessible (Radix), easy to theme with NULogic brand |
| D-08 | Forms | **react-hook-form + Zod** | Same Zod schema validates on client and server |
| D-09 | Client data cache | **TanStack Query**, only where needed (polling, infinite scroll, optimistic UI) | Server components handle most fetching |
| D-10 | DB access ✅ **LOCKED** | **Drizzle ORM (query builder) + typed raw SQL for complex reads.** See section 6 | Near raw-SQL speed, type-safe, single-query reads |
| D-11 | Database ✅ **LOCKED** | **PostgreSQL 18**. Local: Docker `postgres:18`. Demo: **Neon** free tier (via the Vercel Marketplace) | Relational + JSONB + full text + pgvector for AI later |
| D-12 | DB driver | **`pg` (node-postgres)** with a small pool | Standard TCP driver that works on Vercel Node functions and on any server |
| D-13 | Validation | **Zod 4** at every boundary (HTTP, forms, env, external APIs) | Never trust input |
| D-14 | Auth | **Auth port.** Mock adapter for demos. Real provider decided at prod time | Demos need zero auth setup |
| D-15 | Logging | **pino** (JSON logs) + OpenTelemetry-ready request IDs | Structured, works on any host |
| D-16 | Testing | **Vitest** (unit/integration), **PGlite** + Testcontainers (real Postgres), **Playwright** (E2E) | Fast, realistic |

---

## 3. Frontend engineering standards (D-17)

Sixteen areas. Each one lists **what we do** and **what we block**.

### 3.1 Folder structure and layering
```
apps/web/src/
├── app/
│   ├── (marketing)/            # Public pages: SSG/ISR
│   ├── (app)/                  # Logged-in app: SSR
│   │   └── orders/
│   │       ├── page.tsx        # Server component: fetch + compose only
│   │       ├── loading.tsx     # Skeleton
│   │       ├── error.tsx       # Error boundary
│   │       ├── _components/    # Feature-only components
│   │       └── _actions.ts     # Server actions for this feature
│   └── api/                    # Route handlers (only when a real HTTP API is needed)
├── components/                 # App-wide composites (app shell, nav, data-table)
├── lib/                        # Small client/server utilities (cn, formatters)
└── server/container.ts         # Composition root (wires adapters → use cases)
packages/ui/                    # shadcn primitives + NULogic theme (shared across apps)
```

**Component layers (import downward only):**
`packages/ui` primitives (Button, Input) → `components/` composites (DataTable, PageHeader) → `_components/` feature components (OrderCard) → `page.tsx`.

- **Naming:** files `kebab-case.tsx`, components `PascalCase`, hooks `useCamelCase`, one exported component per file.
- **No barrel files** (`index.ts` re-exporting everything). They break tree-shaking and slow builds.
- **Colocate:** a component used by one feature lives inside that feature. Promote it to `components/` when a second feature needs it.

### 3.2 Component design rules
| Rule | Limit / guidance | Enforced by |
|---|---|---|
| File size | **≤ 300 lines** (hard fail at 400) | ESLint `max-lines` |
| Component function | ≤ 150 lines | ESLint `max-lines-per-function` |
| Props | ≤ 7. More than that means split the component or use composition (`children`, slots) | Review + AI rule |
| Responsibility | One job per component. **Fetch in pages, display in components** | Review |
| Variants | Use `cva` (class-variance-authority) like shadcn does. No `if` chains of class names | Review |
| Prop drilling | Max 2 levels. Beyond that, use composition or a scoped context | Review |
| Logic in JSX | No complex expressions inline. Extract them into named variables or helpers | Review |
| Effects | **`useEffect` is for syncing with external systems only.** It's not for deriving state or fetching data | ESLint (`react-hooks`) + review |
| Memoization | **React Compiler on**, so there's no manual `useMemo`/`useCallback` unless profiling shows a need | Config |

### 3.3 Design system (NULogic brand)
- **shadcn/ui** components are copied into `packages/ui`. **Don't edit primitives for one screen.** Wrap them or add a variant instead.
- **Only semantic color classes** (`bg-primary`, `text-muted-foreground`). Tailwind's default palette is removed. Full details are in **section 3B, Theming**.
- **No hard-coded colors, no inline styles, no arbitrary values** like `w-[437px]`, except in documented cases.
- Icons: **lucide-react** only. Toasts: **sonner**. Class merging: the `cn()` helper.
- A **`/design-system` route** (dev only) shows every component and variant, with theme/mode switchers. It's a lightweight alternative to Storybook for POCs.

### 3.4 Mobile-first responsive design
- Write **base classes for mobile**, then add `sm: md: lg: xl:`. Never design desktop-first and patch mobile.
- **Touch targets ≥ 44×44 px**, inputs ≥ 16px font (this stops iOS zoom), and safe-area padding on notched phones.
- **Responsive patterns:** tables become cards on mobile, the sidebar becomes a `Sheet` drawer, and multi-column forms become a single column.
- Use **container queries** (`@container`) for components that live in different widths.
- Playwright tests run on **iPhone + Pixel + desktop** viewports.

### 3.5 Rendering and data fetching
- **Server components by default.** `"use client"` goes only on small leaf components (see section 4 for SSR/SSG/ISR/CSR).
- **Reads:** happen in server components by calling use cases, never via `fetch` to our own API from the server.
- **Writes:** server actions → Zod validation → use case → `revalidateTag` / `revalidatePath`.
- **No waterfalls:** start independent fetches together (`Promise.all`) and stream slow parts with `<Suspense>`.
- **TanStack Query** only for client-side needs: polling, infinite scroll, optimistic UI on complex screens.
- **Never `fetch` in `useEffect`.**

### 3.6 State management: pick the lowest level that works
| State type | Where it lives | Tool |
|---|---|---|
| Server data | Server components / cache | RSC + `"use cache"` (TanStack Query when client-side) |
| Filters, search, pagination, tabs, sorting | **URL** (shareable, survives refresh) | `searchParams` + **nuqs** |
| Form state | The form | **react-hook-form** |
| Local UI (open/closed, hover) | Component | `useState` |
| Rare global client state (e.g. cart, wizard steps) | Small store | **Zustand** (only when truly needed) |

**Blocked:** Redux by default, and copying server data into global client state.

### 3.7 Forms and validation
> Full error contract and field-level error mapping: **section 5C**.

- **One Zod schema** in `packages/contracts` is used by the client form (react-hook-form) **and** the server action.
- Show inline, field-level errors linked with `aria-describedby`.
- Pending state via `useActionState` / `useFormStatus`, the submit button is disabled while pending (**no double submits**), and `useOptimistic` gives instant feedback where it helps.
- Server actions return a typed result (`{ ok, data } | { ok: false, fieldErrors, message }`). They never throw raw errors to the UI.

### 3.8 Loading, empty, error and not-found states
- Every route segment has `loading.tsx` (**skeletons that match the real layout**, so there's no layout shift) and `error.tsx` (friendly message + retry).
- `not-found.tsx` for missing records, plus `global-error.tsx` at the root.
- Every list has a designed **empty state** with a call to action.
- User-facing messages are plain language. No stack traces or error codes.

### 3.9 Performance
| Budget (mobile, p75) | Target |
|---|---|
| LCP | < 2.5 s |
| INP | < 200 ms |
| CLS | < 0.1 |
| First-load JS per route | < 150 KB gzipped |

- Use `next/image` (sized, lazy, modern formats) and `next/font` (self-hosted, no layout shift).
- Use **`next/dynamic`** for heavy client-only components (charts, editors, maps).
- **Virtualize** long lists (> 100 rows) with TanStack Virtual, or paginate.
- Load third-party scripts with `next/script` and `strategy="lazyOnload"`.
- Use `optimizePackageImports` for big icon/util libraries.
- Lighthouse CI fails the build when a budget is exceeded, and Web Vitals are reported in prod via `useReportWebVitals`.

### 3.10 Accessibility (WCAG 2.2 AA)
- **Semantic HTML first** (`button`, `nav`, `main`, `label`). No clickable `div`s.
- Radix (inside shadcn) handles focus traps, ARIA and keyboard for dialogs, menus and selects.
- Visible focus rings, **color contrast ≥ 4.5:1**, never color alone to convey meaning.
- `aria-live` for toasts and async results, and `prefers-reduced-motion` respected.
- Enforced by `eslint-plugin-jsx-a11y` + **axe checks in Playwright**.

### 3.11 Security (frontend side)
- **Server actions are public endpoints.** Every one validates input and checks auth/permissions.
- **Auth checks in the data layer / use cases**, not only in `proxy.ts` (Next 16's replacement for `middleware.ts`).
- Mark DB and secret code with `import 'server-only'`, and only `NEXT_PUBLIC_*` vars reach the browser.
- **No `dangerouslySetInnerHTML`** unless sanitized (DOMPurify), and the CSP header is set.
- **DTOs only:** never pass full DB rows to client components, which could leak hidden fields.

### 3.12 SEO and metadata (public pages)
- `generateMetadata` on every public page, plus Open Graph images, `sitemap.ts`, `robots.ts` and JSON-LD where relevant.
- The logged-in app is `noindex`.

### 3.13 Internationalization and formatting
- **Always format with `Intl`** (dates, numbers, currency) through shared helpers in `lib/format.ts`. Never hand-format.
- Store and send dates in **UTC**, and convert to the user's timezone only for display.
- **i18n-ready:** UI strings are kept in one place per feature. Full i18n (**next-intl**) is turned on only when a client needs multiple languages.

### 3.14 Routing and navigation
- **Route groups** split `(marketing)` / `(app)` / `(auth)`, each with its own layout.
- Use `<Link>` (prefetching) for navigation, and turn on **typed routes** so broken links fail the build.
- Use intercepting/parallel routes for modals that need a shareable URL (e.g. `/orders/123` opens as a modal from the list).

### 3.15 Testing (frontend)
| What | Tool |
|---|---|
| Complex client components (forms, interactive widgets) | Vitest + Testing Library |
| User journeys on mobile + desktop | Playwright |
| Accessibility | axe in Playwright |
| Performance budgets | Lighthouse CI |

No snapshot tests: they break often and catch little.

### 3.16 Code quality and tooling
- **TypeScript strict**, with no `any` and no `@ts-ignore` without a comment.
- **ESLint** (Next, React hooks, jsx-a11y, boundaries) + **Prettier** with `prettier-plugin-tailwindcss` (auto-sorted classes).
- **Husky + lint-staged** run lint, format and typecheck on staged files before every commit.
- **No `console.log`**. Use the logger.

### 3.17 Demo-specific features (help sales)
- **Persona switcher:** the mock auth adapter shows a "log in as Admin / Manager / Customer" picker, so you can demo every role in seconds.
- **Realistic seed data** (`pnpm db:seed`) with synthetic but believable names, numbers and dates.
- **Demo reset:** `pnpm db:reset` restores a clean state before each client meeting.
- **Demo banner** (env flag) so nobody mistakes the demo for production.
- **NULogic branding** applied by default through theme tokens and swappable per client (logo + primary color).

### Example: client component at the leaf only
```tsx
// app/(app)/orders/page.tsx  ← server component (no "use client")
export default async function OrdersPage({ searchParams }: PageProps) {
  const filters = ordersSearchParams.parse(await searchParams);            // URL state
  const orders = await container.orders.listOrders.execute(filters);       // 1 query
  return (
    <div className="flex flex-col gap-4 p-4 md:p-8">                        {/* mobile first */}
      <OrderFilters />                                                       {/* tiny "use client" island */}
      {orders.items.length === 0 ? <OrdersEmptyState /> : <OrdersTable rows={orders.items} />}
    </div>
  );
}
```

---

## 3B. Theming system (D-26): built in from day one

**Goal:** a demo ships with **one theme** (NULogic or the client's brand). Production gets **multiple color themes, light/dark mode, and user or tenant theme options** with **zero component changes**, by flipping config.

### What a "theme" controls
| Axis | Options at start | How it switches |
|---|---|---|
| **Color preset** | `nulogic` (default), `neutral`, `ocean`, `forest`, `sunset`, `royal`, plus any `client-<name>` | `data-theme="..."` on `<html>` |
| **Mode** | `light`, `dark`, `system` | `.dark` class on `<html>` (next-themes) |
| **Radius** | `none`, `sm`, `md` (default), `lg` | `data-radius="..."` → `--radius` |
| **Fonts** | Heading + body per preset (NULogic: Montserrat + Open Sans) | `--font-heading`, `--font-body` |
| **Logo / favicon** | Per preset (light + dark versions) | Theme registry entry |
| Density *(later, optional)* | `comfortable`, `compact` | `data-density` → spacing tokens |

### Three-layer token architecture
```
Layer 1: PRIMITIVES (raw brand colors)          --nu-lapis-blue: #050766
         Only theme files may use these.                │
                                                        ▼
Layer 2: SEMANTIC TOKENS (the contract)          --primary: var(--nu-lapis-blue)
         Every theme MUST define all of them,           │
         for light AND dark.                            ▼
Layer 3: TAILWIND UTILITIES (what code uses)     bg-primary  text-primary-foreground
         Components ONLY use these.
```
Components say **what something is** (`bg-primary`, `text-muted-foreground`, `border-input`), never **what color it is** (`bg-blue-900`, `#050766`). That's the whole trick: change the theme, and every component follows.

### The token contract: required base + derived defaults
**Files:** `packages/ui/src/theme/contract.css` (all tokens), `tokens.css` (Tailwind mapping), `themes/*.css` (one file per theme).

A theme sets **13 required base tokens**. About 90 others **derive automatically** (via `var()` / `color-mix()`), and a theme can override any of them.
Roles that share a color today (e.g. primary = link = accent = ring) are still **separate tokens**, so a theme can split them later without touching components.

| Group | Tokens | Default if the theme doesn't set it |
|---|---|---|
| **Required base** | `background`, `surface`, `surface-raised`, `foreground`, `foreground-subtle`, `muted-foreground`, `primary`, `primary-hover`, `primary-foreground`, `success`, `warning`, `info`, `danger` | (must be set) |
| Surfaces | `surface-sunken`, `dialog`, `dialog-foreground`, `overlay`, `media`, `inverse`, `inverse-foreground` | sunken = background + 4% foreground · dialog = surface-raised · overlay = black 60% · media = black · inverse = foreground/background swapped |
| Paper (stays light in dark themes) | `paper`, `paper-foreground`, `paper-muted-foreground`, `paper-border`, `paper-link` | White paper with dark text. Wrap a region in `data-surface="paper"` |
| Text | `heading`, `placeholder`, `disabled-foreground` | heading = foreground · placeholder = muted · disabled = muted 60% |
| Primary roles | `primary-active`, `highlight`, `link`, `link-hover`, `accent`, `accent-foreground`, `accent-ink`, `on-accent`, `ring`, `ring-offset`, `selection` | All = `primary` / `primary-hover` / `primary-foreground` |
| Brand CTA | `brand`, `brand-foreground`, `brand-gradient` | = primary |
| Secondary (outlined) | `secondary`, `secondary-hover`, `secondary-foreground`, `secondary-border` | transparent · subtle-fill · foreground · foreground 60% |
| Neutral fills | `subtle-fill`, `subtle-fill-strong` | background + 7% / 14% foreground |
| Lines | `border`, `border-strong`, `input` | foreground at 12% / 24% / 62% opacity (input is stronger to pass 3:1) |
| Status | `{success,warning,info,danger}-foreground`, `-subtle`, `-ink`, `danger-hover` | foreground = background · subtle = 14% tint · ink = the status color |
| Charts | `chart-1`…`chart-5`, `chart-grid`, `chart-axis` | primary, info, success, warning, danger · border · muted |
| Navigation | `sidebar`, `sidebar-foreground`, `sidebar-muted-foreground`, `sidebar-active`, `sidebar-active-foreground`, `sidebar-border`, `header`, `header-foreground` | surface-based |
| Elevation | `shadow-color`, `elevation-sm/md/lg` | Soft in light, stronger in dark |
| Shape, type, motion | `radius`, `typeface-heading/body/mono`, `motion-fast/normal/ease` | 0.5rem · system fonts · 120/200ms |
| shadcn aliases | `card`, `popover`, `muted`, `destructive`, `sidebar-primary`, `sidebar-accent`, `sidebar-ring` … | Point at our tokens. Our own code doesn't use them |

**Design rules learned from past projects**
- **Status colors must never look like the primary.** For example, in a gold theme the warning color is orange, so it can't be mistaken for a gold button. `theme:check` will flag hue clashes.
- **Borders derive from foreground at low opacity**, so they adapt to any background automatically.
- **Form field borders (`input`) are stronger than dividers (`border`)**: WCAG requires 3:1 for field boundaries.
- **shadcn note:** shadcn uses `bg-accent` for menu-item hover. In our pattern `accent` is a brand color, so our copies of shadcn components use `bg-subtle-fill` for hover (a one-time change when adding components).

### File layout
```
packages/ui/
├── src/theme/
│   ├── contract.css          # ✅ every token + derived defaults + paper scope + radius presets
│   ├── tokens.css            # ✅ Tailwind v4 mapping (bg-surface-raised, text-accent-ink …); default palette removed
│   ├── themes/
│   │   ├── nulogic.css       # ✅ light + dark
│   │   ├── example-midnight-gold.css  # ✅ reference example (dark-only)
│   │   └── client-*.css      # generated per client: pnpm theme:create
│   ├── registry.ts           # theme list: id, label, swatch, logo, supported modes
│   ├── theme-script.tsx      # applies saved theme before first paint (no flash)
│   ├── theme-provider.tsx    # useTheme() → { preset, mode, radius, set… }
│   └── theme-switcher.tsx    # dropdown, hidden when NEXT_PUBLIC_THEME_SWITCHER=false
└── scripts/
    └── theme-check.cjs       # ✅ contrast + completeness check (CI)
```
✅ = already written.

### Example theme: only the differences are written
```css
:root[data-theme="midnight-gold"] {
  /* Required base */
  --background: #0E1012;  --surface: #151A22;  --surface-raised: #151613;
  --foreground: #FFFFFF;  --foreground-subtle: #D6D6D6;  --muted-foreground: #989898;
  --primary: #E8B758;  --primary-hover: #F2D596;  --primary-foreground: #0E1012;
  --success: #5CC98A;  --warning: #F5873A;  --info: #7FB2F0;  --danger: #F25C5C;
  /* Overrides */
  --secondary-border: #6E737B;  --subtle-fill: #1C222C;  --subtle-fill-strong: #2A313D;
  --dialog: #151A22;  --inverse: #FFFFFF;  --inverse-foreground: #0E1012;
  /* link, accent, highlight, ring, accent-ink → primary automatically
     border, input → foreground at low opacity automatically */
}
```
The NULogic theme (light + dark) is in `themes/nulogic.css`. It splits the roles: **primary** = Lapis Blue, **accent / link** = Purple, **brand CTA** = deep Red `#D3222A`, and **danger** = Crimson `#B42318`, so delete buttons never look like brand CTAs.

### Contrast check: `pnpm theme:check` (built)
`packages/ui/scripts/theme-check.cjs` loads every theme in Chromium, resolves every token (including `color-mix`) and checks **41 text/UI pairs** per theme × mode. It fails CI below 4.5:1 for text or 3:1 for UI. Current result: **NULogic light 41/41, NULogic dark 41/41, Midnight Gold 41/41.**

### Theme presets: generated, not hand-written
Hand-writing 40+ tokens × 2 modes × 6 presets is error-prone. Instead:
- **`createTheme({ primary, neutralHue, fonts })`** (in `packages/ui/scripts`) generates the full light + dark token set from **one brand color**, using OKLCH color math (`culori`) so lightness steps are consistent.
- **NULogic is hand-tuned** (above). The other presets are generated, then reviewed.
- **New client brand in minutes:**
  ```bash
  pnpm theme:create --name acme --primary "#0F766E" --heading-font "Poppins" --body-font "Inter"
  ```
  This writes `themes/client-acme.css` + a registry entry, and runs the contrast check.

### Configuration: demo vs production (env only, no code changes)
| Setting | Demo | Production |
|---|---|---|
| `NEXT_PUBLIC_DEFAULT_THEME` | `nulogic` or `client-acme` | Client's brand |
| `NEXT_PUBLIC_ENABLED_THEMES` | Just the default | e.g. `client-acme,neutral,ocean` |
| `NEXT_PUBLIC_THEME_SWITCHER` | `false` (hidden) | `true` |
| `NEXT_PUBLIC_DEFAULT_MODE` | `light` | `system` |
| `NEXT_PUBLIC_ALLOW_DARK_MODE` | `true` | `true` |
| Where the choice is saved | Browser (localStorage) | Browser + user profile via a `UserPreferences` port (later: per-tenant default) |

### How switching works (and stays fast)
- **Mode (light/dark/system):** handled by **next-themes**, which toggles the `.dark` class.
- **Color preset + radius:** our `theme-script.tsx` (a few lines in `<head>`) reads the saved choice and sets `data-theme` / `data-radius` **before the first paint**, so there's no flash of the wrong theme.
- **Pages stay static** (SSG/ISR still work) because we don't read cookies in the root layout to pick the theme.
- All theme CSS is tiny (only variables), so loading every preset upfront costs a few KB.

### Enforcement (so themes never break)
| Risk | Blocked by |
|---|---|
| Dev uses `bg-blue-500` / `text-red-600` | **Default palette removed**: the class doesn't exist, so the style never applies (and lint flags unknown classes) |
| Dev hard-codes `#050766` or `rgb()` in a component | ESLint rule: no color literals outside `packages/ui/src/theme/**` |
| A theme misses a token | `pnpm theme:check` validates every theme against the contract (CI) |
| Poor contrast in some theme/mode | `pnpm theme:check` computes WCAG contrast for every token pair, in every theme × mode (CI fails below 4.5:1 text / 3:1 UI) |
| Theme looks broken on a page | Playwright screenshots key pages in every **theme × mode** combination |
| Charts ignore theme | Charts read `--chart-1..5` only |

The dev-only **`/design-system`** page has the theme, mode and radius switchers, so anyone can preview every component in every theme instantly.

---

## 4. Rendering strategy: SSR vs SSG vs ISR vs CSR (D-19)

**Rule: static where possible, dynamic where necessary, client-side only for interactivity.**

| Page type | Strategy | How in Next.js 16 | Example |
|---|---|---|---|
| Marketing, landing, docs | **SSG** (build time) | Default for pages with no dynamic data | Home, pricing, about |
| Public content that changes sometimes | **ISR** (static + revalidate) | `"use cache"` + `cacheLife('hours')` / `revalidateTag` on update | Product catalog, blog |
| Logged-in, user-specific pages | **SSR with streaming** | Dynamic server components + `<Suspense>` | Dashboard, orders, admin |
| Highly interactive widgets | **CSR island** inside an SSR page | Small `"use client"` component | Charts, drag & drop, live chat |
| Real-time data | SSR shell + client polling / SSE | TanStack Query or EventSource | Live status boards |

**Avoid:** a whole app built as one big client-side SPA (`"use client"` at the top of the layout). It's slow on mobile, bad for SEO and hard to secure.

---

## 5. Backend engineering standards (D-20)

Fifteen areas. Each lists **what we do**, **what we block**, and a **decision ID** (`B-xx`) to lock.

### 5.1 Layers and the dependency rule
| Layer | Lives in | Contains | Can import |
|---|---|---|---|
| **Domain** | `packages/core/src/<feature>/domain` | Entities, value objects, business rules, domain errors, domain events | Shared kernel only |
| **Application** | `packages/core/src/<feature>/application` + `ports/` | Use cases (one per action), ports (interfaces), input/output DTOs | Domain |
| **Adapters** | `packages/adapters/*` | DB repositories, read models, auth, email, storage, LLM, job queue | Ports, Domain |
| **Delivery** | `apps/web` (pages, server actions, route handlers) | Parse input → call use case → map result to UI/HTTP | Use cases via the container |
| **Composition root** | `apps/web/src/server/container.ts` | Wires adapters to ports from env config | Everything (the only place that may) |

**Shared kernel** (`packages/core/src/shared`): `Result`, error base classes, `Id` (UUID v7), `Clock`, `Page<T>`, `Actor`, `Money`. These are small, pure and dependency-free.

```
packages/core/src/
├── shared/                         # Result, errors, ids, clock, pagination, actor
└── orders/
    ├── domain/
    │   ├── order.ts                # Entity: state + rules (cancel(), addItem())
    │   ├── order-status.ts         # Value object
    │   ├── order-errors.ts         # OrderNotFound, OrderAlreadyShipped …
    │   └── order-events.ts         # OrderCancelled …
    ├── application/
    │   ├── cancel-order.ts         # Command use case
    │   ├── list-orders.ts          # Query use case
    │   └── order-policies.ts       # Who may do what
    └── ports/
        ├── order-repository.ts     # Write side (aggregates)
        └── order-read-model.ts     # Read side (screen DTOs, 1 query)
```

### 5.2 How requests enter the backend (B-01)
| Need | Use | Why |
|---|---|---|
| **Page reads** (UI) | Server component calls the **use case directly** | No HTTP hop, no extra serialization, fastest |
| **Mutations from our UI** | **Server actions** → use case | Built-in CSRF/origin check, typed, progressive enhancement |
| **External consumers** (mobile, partners, integrations) | **Route handlers** `/api/v1/...` → same use case | A real HTTP contract, versioned, documented |
| **Webhooks** (Stripe, etc.) | Route handler with **signature verification** → use case | Must verify the sender |
| **Client-side polling / infinite scroll** | Route handler (GET) → query use case | TanStack Query needs a URL |

**Blocked:** server components calling our own `/api/*` over HTTP, and business logic inside server actions or route handlers (they stay under ~30 lines: parse → call → map).

### 5.3 The standard request flow
```ts
// apps/web/src/app/(app)/orders/_actions.ts — delivery (thin)
'use server';
export async function cancelOrderAction(input: unknown) {
  const actor = await requireActor();                           // authN (who)
  const parsed = CancelOrderInput.safeParse(input);             // validation (shape)
  if (!parsed.success) return toFormError(parsed.error);

  const result = await container.orders.cancelOrder.execute(actor, parsed.data);
  if (result.isErr()) return toActionError(result.error);       // domain error → UI message

  revalidateTag(`orders:${actor.userId}`);                      // cache invalidation (framework concern)
  return { ok: true as const };
}

// packages/core/src/orders/application/cancel-order.ts — business logic (pure)
export class CancelOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly uow: UnitOfWork,
    private readonly events: EventPublisher,
    private readonly clock: Clock,
  ) {}

  async execute(actor: Actor, input: CancelOrderInput): Promise<Result<void, CancelOrderError>> {
    return this.uow.run(async () => {
      const order = await this.orders.findById(input.orderId);
      if (!order) return err(new OrderNotFound(input.orderId));
      if (!canCancelOrder(actor, order)) return err(new Forbidden('order.cancel')); // authZ (what)

      const cancelled = order.cancel(this.clock.now(), input.reason);               // domain rule
      if (cancelled.isErr()) return cancelled;

      await this.orders.save(order);                         // optimistic lock on `version`
      await this.events.publish(order.pullEvents());         // dispatched AFTER commit
      return ok(undefined);
    });
  }
}
```

### 5.4 Domain modeling: pragmatic DDD (B-02)
- **Entities own their rules.** `order.cancel()` checks "can't cancel a shipped order". Use cases don't reach in and set `order.status = 'cancelled'`.
- **Value objects** for concepts with rules: `Email`, `Money`, `OrderStatus`, `DateRange`. They validate once on creation and are immutable.
- **Aggregates are small.** An Order includes its line items. It does **not** include the Customer. Aggregates reference each other by ID only.
- **For simple CRUD features**, use cases can be thin (validate → save). **The code still lives in `core`**, so rules can grow there later without a refactor.
- **No anemic "service" god-classes** (`OrderService` with 40 methods). Write one use case per action.

### 5.5 Use case rules (B-03)
| Rule | Why |
|---|---|
| One class/function per action: `CreateOrder`, `CancelOrder`, `ListOrders` | Small, testable, easy for AI to generate correctly |
| First arg is always the **`Actor`** (userId, roles, later orgId) | AuthZ is impossible to forget, and multi-tenancy can be added later |
| Input = validated DTO, output = DTO. **Never return DB rows or entities to delivery** | Prevents leaking internal fields to the client |
| Returns `Result<T, E>` for expected failures | Callers must handle errors (the type system enforces it) |
| Dependencies come in through the constructor as **ports** | Swap adapters freely, test with in-memory fakes |
| No `new Date()`, `Math.random()` or `crypto.randomUUID()` directly. Use the `Clock` / `IdGenerator` ports | Deterministic tests |
| ≤ 150 lines per use case file | Forces focus |

### 5.6 Validation: two kinds, two places
| Kind | Example | Where | Tool |
|---|---|---|---|
| **Shape** (is the input well-formed?) | email is a string, qty is a positive int | Delivery boundary (server action / route handler) | Zod schema from `packages/contracts` (shared with the UI form) |
| **Business rules** (is it allowed?) | can't cancel a shipped order, stock must be available | Domain entities / use cases | Plain TypeScript, returns domain errors |

Also validate **external API responses and env vars** with Zod. Never trust data crossing a boundary.

### 5.7 Error handling (B-04)
> Full frontend + backend error contract: **section 5C**.

**Error taxonomy** (in the shared kernel). Every error has a stable `code` the UI can translate:

| Error type | Meaning | HTTP | UI behavior |
|---|---|---|---|
| `ValidationError` | Bad input shape | 400 | Field errors |
| `Unauthenticated` | Not logged in | 401 | Redirect to login |
| `Forbidden` | Logged in, not allowed | 403 | "You don't have access" |
| `NotFound` | Resource missing (or hidden) | 404 | Not-found page |
| `Conflict` | Version clash / duplicate | 409 | "Someone else changed this, reload" |
| `BusinessRuleViolation` | Domain rule broken | 422 | Show the rule message |
| `RateLimited` | Too many requests | 429 | Retry later |
| `ExternalServiceError` | Third party failed | 502/503 | "Try again shortly" |
| Unexpected (thrown) | Bug | 500 | Generic message. Full details logged, never shown |

- **Expected** failures → `Result.err(...)`. **Unexpected** failures → `throw`, caught by one error boundary/handler, logged with `requestId`.
- Route handlers return **RFC 9457 Problem Details** JSON: `{ type, title, status, code, detail, requestId }`.
- We use our own tiny `Result` type (~30 lines in the shared kernel) instead of a library, so there's nothing to learn and no lock-in.

### 5.8 Authentication and authorization (B-05)
> Full design: **section 5B**.

- **AuthN** sits behind an `AuthProvider` port: `auth-mock` for demos (persona switcher), and the real provider is chosen at prod time.
- **AuthZ** is **permission-based RBAC** in `core`:
  ```ts
  // packages/core/src/orders/application/order-policies.ts
  export const canCancelOrder = (actor: Actor, order: Order) =>
    actor.can('order:cancel:any') || (actor.can('order:cancel:own') && order.customerId === actor.userId);
  ```
  Roles map to permissions in one file. Code checks **permissions**, never role names (`if (role === 'admin')` is blocked).
- **Checked in every use case**, not only in `proxy.ts`. Proxy checks are just a fast redirect for logged-out users.
- **Return `NotFound` instead of `Forbidden`** when the user shouldn't even know the record exists.

### 5.9 Transactions, consistency and concurrency (B-06)
- **`UnitOfWork` port:** the use case defines the transaction boundary and the Drizzle adapter implements it (`db.transaction`).
- **One aggregate per transaction** as the default. Cross-aggregate effects go through **domain events**.
- **Optimistic locking:** aggregate tables have a `version` column. `UPDATE ... WHERE id = $1 AND version = $2`, and 0 rows updated → `Conflict`. This prevents lost updates when two users edit the same record.
- **Side effects happen after commit** (emails, webhooks, notifications), via domain events:
  - **Demo:** an in-process event dispatcher runs handlers after commit.
  - **Prod (later):** the **transactional outbox** pattern (events saved in the same transaction, then delivered by a worker), so nothing is lost if the process crashes. Only the adapter changes.
- **Idempotency:** `POST` route handlers accept an `Idempotency-Key` header. Retries never create duplicates (important for payments and orders).

### 5.10 Background and slow work (B-07)
- Anything over ~2s (reports, bulk imports, emails, LLM batch calls) goes behind a **`JobQueue` port**.
- **Demo adapter:** runs the job in-process with Next.js `after()`, which runs after the response is sent, with no extra infra and zero cost.
- **Prod adapter (decided later):** a durable queue (e.g. Inngest, Trigger.dev, SQS). The use cases don't change.
- Jobs must be **idempotent** (safe to run twice) and carry only IDs, not big payloads.

### 5.11 External integrations (adapters)
- Every third party (payment, email, CRM, LLM, maps) gets **its own port + adapter**. **Vendor types never leak into core**, because the adapter maps them (anti-corruption layer).
- A shared **HTTP adapter base** provides timeout (10s default), retry with exponential backoff + jitter (idempotent calls only), a circuit breaker for flaky services, and structured logging of every call (latency, status, no secrets).
- **Mock adapter for every integration** with realistic fake responses, so demos never depend on, or pay for, real third-party accounts.
- **LLM port** (relevant for AI POCs): `complete()`, `stream()`, `embed()`. Prompts are versioned files, token usage and cost are logged per call, and the provider is swappable via config.

### 5.12 API design (route handlers, when needed) (B-08)
- **REST, versioned:** `/api/v1/orders`, `/api/v1/orders/{id}/cancel` (actions as sub-resources).
- **Consistent list contract:** `?limit=20&cursor=...&sort=-createdAt&status=open` → `{ items, nextCursor }`.
- **OpenAPI generated from the same Zod schemas** (`zod-openapi`), so the docs can't drift from the code. They're served at `/api/docs` (on a `paper` surface).
- **JSON field names in camelCase**, ISO-8601 UTC dates, and money as `{ amountMinor, currency }`.
- **Security:** CORS allowlist, rate limiting (`RateLimiter` port), auth via session or API key, and request size limits.

### 5.13 Caching (B-09)
- **Caching is a delivery concern**, kept out of `core`. Server components wrap **query** use cases with Next.js `"use cache"` + `cacheTag(...)`.
- **Commands invalidate** with `revalidateTag(...)` in the server action after a successful use case.
- **Tag naming convention:** `<entity>:<id>` and `<entity>:list:<scope>` (e.g. `order:123`, `orders:list:user-42`).
- **Never cache** user-specific data under a shared tag, and never cache anything permission-dependent without the user in the key.

### 5.14 Dependency injection and configuration (B-10)
- **Manual DI, no DI container library.** `container.ts` builds adapters once per process and use cases from them with plain `new`. It's easy to read, has no decorators and no magic.
- **Adapter selection from env:** `AUTH_ADAPTER=mock|real`, `EMAIL_ADAPTER=mock|real`, `JOB_ADAPTER=inprocess|queue`. Converting a POC to production is mostly changing these values.
- **Per-request context** (`Actor`, `requestId`) is passed **explicitly** as arguments. No hidden globals.
  ```ts
  // apps/web/src/server/container.ts
  const env = loadEnv();                                         // Zod-validated
  const db = createDb(env.DATABASE_URL);
  const orderRepo = new DrizzleOrderRepository(db);
  const emailer = env.EMAIL_ADAPTER === 'mock' ? new MockEmailer() : new RealEmailer(env);
  export const container = {
    orders: {
      cancelOrder: new CancelOrder(orderRepo, new DrizzleUnitOfWork(db), new InProcessEvents(), systemClock),
      listOrders: new ListOrders(new DrizzleOrderReadModel(db)),
    },
  };
  ```

### 5.15 Audit, logging and data protection
- **Audit columns** on business tables: `created_by`, `updated_by` (from `Actor`).
- **Audit log table** for sensitive actions (role changes, deletions, exports): who, what, when, before/after.
- **Logs:** structured JSON with `requestId`, `actorId`, `useCase`, `durationMs`, `queryCount`. **Never log** passwords, tokens or full PII (pino `redact` paths).
- **PII fields** are marked in the schema so they can be masked in logs and exports.

### Plain truth about "switch Postgres to MongoDB easily"
- **Business logic: zero changes.** That is guaranteed by the ports.
- **Adapters: rewritten.** The Mongo repository is new code, but it's isolated and mechanical, and the same contract tests verify both adapters.
- To make that possible, ports are designed around **business needs** (`findOpenOrdersForCustomer`), never around tables (`selectFromOrdersJoinItems`).

### Backend enforcement (added to section 12)
| Bad practice | Blocked by |
|---|---|
| Business logic in server actions / route handlers | Lint: max ~30 lines per action/handler + `/new-feature` generator puts logic in core |
| `core` importing Next, Drizzle, vendor SDKs | `eslint-plugin-boundaries` + `dependency-cruiser` |
| Use case without `Actor` | Base type `UseCase<I, O>` requires `execute(actor, input)` |
| Role-name checks (`role === 'admin'`) | Custom lint rule |
| `new Date()` / `Math.random()` in core | Lint rule (`no-restricted-globals` / syntax) |
| Returning entities/rows to the UI | Output DTO types + lint on delivery imports |
| Unhandled `Result` | Lint rule: results must be checked (`@typescript-eslint/no-floating-promises` + custom) |
| Missing timeout on external calls | Only the shared HTTP adapter base may call `fetch` in adapters |

---

## 5B. Authentication and authorization (D-27)

### Three checkpoints, three different jobs
| Where | Job | Is it security? |
|---|---|---|
| **`proxy.ts`** (Next 16's replacement for middleware) | Fast redirect to `/login` if there's no session cookie | ❌ No. Convenience only |
| **Use case** (`packages/core`) | **AuthZ:** is this actor allowed to do this to this record? | ✅ **Yes. The real gate** |
| **UI** (`<Can>`, hidden/disabled buttons) | Don't show actions the user can't take | ❌ No. UX only |

Plus **data scoping** in read models (5B.5), so a user can never *see* records they don't own.

### 5B.1 Authentication (who are you?)
`AuthProvider` port, with adapters chosen by `AUTH_ADAPTER`:

| Adapter | Use | Notes |
|---|---|---|
| **`auth-mock`** | Demos | **Persona switcher** ("Sign in as Admin / Manager / Member / Viewer"). Signed cookie, zero setup. **The app refuses to boot with `auth-mock` when `APP_ENV=production`** |
| **`auth-better-auth`** (recommended for prod) | Production | Self-hosted, free, stores users in **our Postgres via Drizzle**. Plugins: email/password, Google/Microsoft login, **SSO/OIDC** for enterprise clients (Entra ID, Okta, Cognito), organizations, 2FA, passkeys |
| `auth-clerk` (alternative) | When a client wants hosted auth | Fastest setup, paid per active user, user data lives at Clerk |

**Session rules (any adapter)**
- Cookie: `HttpOnly`, `Secure`, `SameSite=Lax`, rotated on login, invalidated server-side on logout.
- **Database sessions** (revocable: "log out all devices" works), with a short cookie cache for speed.
- Login errors are **generic** ("Invalid email or password"), so attackers can't tell which emails exist.
- Login and password reset are **rate limited**.
- Passwords are hashed by the auth library (scrypt/argon2). We never touch raw passwords.

### 5B.2 The `Actor`: who is calling, passed everywhere
```ts
// packages/core/src/shared/actor.ts
export type Actor = {
  userId: string;
  sessionId: string;
  roles: readonly Role[];
  permissions: ReadonlySet<Permission>;
  orgId?: string;                         // reserved for multi-tenancy later
  can(permission: Permission): boolean;
};
```
```ts
// apps/web/src/server/auth.ts — delivery
import { cache } from 'react';
export const getActor = cache(async () => container.auth.getActor(await headers())); // once per request

export async function requireActor() {                     // for pages
  const actor = await getActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(currentPath())}`);
  return actor;
}
export async function actorOrError() {                     // for server actions: never redirect mid-form
  const actor = await getActor();
  return actor ? ok(actor) : err(new Unauthenticated());
}
```

### 5B.3 Authorization model: permission-based RBAC + ownership rules
**Permission format:** `resource:action[:scope]`, e.g. `order:read:own`, `order:read:any`, `order:cancel:own`, `user:manage`.

```ts
// packages/contracts/src/auth/permissions.ts  (shared by server AND UI)
export const PERMISSIONS = [
  'order:read:own', 'order:read:any', 'order:create',
  'order:cancel:own', 'order:cancel:any',
  'user:read', 'user:manage', 'settings:manage',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLES = ['admin', 'manager', 'member', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  admin:   PERMISSIONS,
  manager: ['order:read:any', 'order:create', 'order:cancel:any', 'user:read'],
  member:  ['order:read:own', 'order:create', 'order:cancel:own'],
  viewer:  ['order:read:own'],
};
```
```ts
// packages/core/src/orders/application/order-policies.ts  (record-level rules)
export const canCancelOrder = (actor: Actor, order: Order) =>
  actor.can('order:cancel:any') ||
  (actor.can('order:cancel:own') && order.customerId === actor.userId);
```
**Rules**
- Code checks **permissions**, never role names. `if (role === 'admin')` is blocked by lint.
- Roles → permissions mapping lives in **one file**. In prod it can move to the DB (admin UI) behind a `PermissionResolver` port without changing any check.
- Record-level rules (ownership, status, org) live in **policy functions** in `core`, and are unit-tested as a matrix (role × action × owner/not-owner).

### 5B.4 Authorization in the UI (UX only)
```tsx
// Server component
{actor.can('order:cancel:own') && <CancelOrderButton orderId={order.id} />}

// Client component: the layout passes the actor's permission list (just strings) to a provider
const { can } = usePermissions();
<Button disabled={!can('order:create')}>New order</Button>
```
The server still re-checks in the use case. Hiding a button is not security.

### 5B.5 Data scoping: prevent "change the ID in the URL" attacks (IDOR)
Every read model takes a **scope** built from the actor, so unauthorized rows are never queried:
```ts
// packages/core/src/orders/application/list-orders.ts
const scope = actor.can('order:read:any') ? { kind: 'all' } : { kind: 'customer', customerId: actor.userId };
return this.readModel.list({ scope, ...input });      // adapter adds WHERE customer_id = $1
```
- Single-record reads: not found **or** not allowed → return **`NotFound`** (404), so we don't reveal that it exists.
- Integration tests include an **"other user's ID" test** for every detail endpoint.

### 5B.6 Session expiry and auth errors in the UI
| Situation | Behavior |
|---|---|
| Not logged in, opens a protected page | Redirect to `/login?next=/that/page`, and return there after login |
| **Session expires while filling a form** | Submit returns `unauthenticated` → **re-login dialog opens, form data is kept**, then the submit retries |
| Logged in, no permission (page) | "You don't have access to this page" + link home (403 page) |
| Logged in, no permission (action) | Form-level alert. The button should already be hidden, so this is a fallback |
| Permission-denied events | Logged at `warn` + written to the audit log |

---

## 5C. Unified error handling: one contract, frontend + backend (D-28)

**Goal:** every error, from Zod, a business rule, auth, the DB or a third party, travels in **one shape** and appears in the **right place**: under the exact field, at the top of the form, as a toast, or as an error page.

### 5C.1 The error flow
```
Domain / use case             Delivery (server action / route handler)        UI
─────────────────             ────────────────────────────────────────        ──
DomainError(code, field?) ──► toAppError()  ──► ActionResult { ok:false, ──► useActionForm()
Zod issues (path)         ──►  maps to       ──►   error: AppErrorDTO }   ──►  ├─ fieldErrors → under each field
Unexpected throw          ──►  AppErrorDTO   ──► Problem Details (API)    ──►  ├─ formErrors  → alert at top of form
                               + requestId,                                    ├─ auth        → re-login dialog
                               logs it                                         └─ other       → toast + reference ID
```

### 5C.2 The shared contract (`packages/contracts/src/errors.ts`)
```ts
// One catalog of codes → user-facing messages (i18n-ready: swap this file per language)
export const ERROR_MESSAGES = {
  // General
  'common.unexpected':       'Something went wrong. Please try again.',
  'common.validation':       'Please fix the highlighted fields.',
  'auth.unauthenticated':    'Please sign in to continue.',
  'auth.session_expired':    'Your session expired. Sign in again; your changes are kept.',
  'auth.forbidden':          "You don't have permission to do this.",
  'resource.not_found':      "We couldn't find that {resource}.",
  'resource.conflict':       'Someone else updated this {resource}. Reload to see the latest version.',
  'rate_limited':            'Too many attempts. Try again in {seconds} seconds.',
  'external.unavailable':    '{service} is not responding. Please try again shortly.',
  // Field-level (generic)
  'field.required':          'This field is required.',
  'field.too_short':         'Must be at least {min} characters.',
  'field.too_long':          'Must be at most {max} characters.',
  'field.invalid_email':     'Enter a valid email address.',
  'field.invalid_format':    'This value is not in the right format.',
  // Field-level (business). Each feature adds its own
  'user.email_taken':        'An account with this email already exists.',
  'order.insufficient_stock':'Only {available} left in stock.',
  'order.already_shipped':   'This order has already shipped and can no longer be cancelled.',
} as const;
export type ErrorCode = keyof typeof ERROR_MESSAGES;

export type ErrorKind =
  | 'validation' | 'unauthenticated' | 'forbidden' | 'not_found'
  | 'conflict' | 'business_rule' | 'rate_limited' | 'external' | 'unexpected';

export type FieldError = { code: ErrorCode; message: string };

export type AppErrorDTO = {
  kind: ErrorKind;
  code: ErrorCode;
  message: string;                                   // already resolved, safe to show
  fieldErrors?: Record<string, FieldError[]>;        // key = field path: 'email', 'items.2.quantity'
  formErrors?: FieldError[];                         // errors not tied to one field
  retryAfterSeconds?: number;
  requestId: string;                                 // shown as "Reference: …" for support
};

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: AppErrorDTO };
```

### 5C.3 Backend: errors can point at a field
```ts
// packages/core/src/shared/errors.ts
export abstract class DomainError {
  abstract readonly kind: ErrorKind;
  constructor(
    readonly code: ErrorCode,
    readonly params: Record<string, string | number> = {},
    readonly field?: string,                          // ← ties the error to a form field
  ) {}
}
export class BusinessRuleViolation extends DomainError { readonly kind = 'business_rule'; }
export class NotFound      extends DomainError { readonly kind = 'not_found'; }
export class Conflict      extends DomainError { readonly kind = 'conflict'; }
export class Forbidden     extends DomainError { readonly kind = 'forbidden'; }
export class Unauthenticated extends DomainError { readonly kind = 'unauthenticated'; }
// …

// In a use case:
if (await this.users.existsByEmail(input.email))
  return err(new BusinessRuleViolation('user.email_taken', {}, 'email'));          // → under Email field

if (stock < input.items[i].quantity)
  return err(new BusinessRuleViolation('order.insufficient_stock', { available: stock }, `items.${i}.quantity`)); // → under that row
```
```ts
// apps/web/src/server/errors.ts — ONE mapper used by every server action and route handler
export function toAppError(error: unknown, requestId: string): AppErrorDTO {
  if (error instanceof z.ZodError) {
    const fieldErrors: Record<string, FieldError[]> = {};
    for (const issue of error.issues) {
      const path = issue.path.join('.');                                   // 'items.2.quantity'
      (fieldErrors[path] ??= []).push({ code: issue.message as ErrorCode, message: t(issue.message as ErrorCode, issue) });
    }
    return { kind: 'validation', code: 'common.validation', message: t('common.validation'), fieldErrors, requestId };
  }
  if (error instanceof DomainError) {
    const fe = { code: error.code, message: t(error.code, error.params) };
    return {
      kind: error.kind, code: error.code, message: fe.message, requestId,
      ...(error.field ? { fieldErrors: { [error.field]: [fe] } } : { formErrors: [fe] }),
    };
  }
  logger.error({ err: error, requestId }, 'unexpected error');            // full details in logs only
  return { kind: 'unexpected', code: 'common.unexpected', message: t('common.unexpected'), requestId };
}
```
- **Zod is configured once** (`z.config({ customError })`) to emit our **codes** (`field.required`, `field.too_short` …), so client-side and server-side validation show the **same messages**.
- **Route handlers** return the same `AppErrorDTO` inside an RFC 9457 Problem Details body (`application/problem+json`) with the right HTTP status. The client `apiFetch()` helper turns it back into `AppErrorDTO`.

### 5C.4 Frontend: one hook puts every error in the right place
```ts
// apps/web/src/lib/forms/use-action-form.ts
export function useActionForm<S extends z.ZodType, R>(
  schema: S,
  action: (values: z.infer<S>) => Promise<ActionResult<R>>,
  opts: { onSuccess?: (data: R) => void } = {},
) {
  const form = useForm<z.infer<S>>({ resolver: zodResolver(schema), mode: 'onTouched' });
  const [formError, setFormError] = useState<AppErrorDTO | null>(null);
  const reauth = useReauthDialog();

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const res = await action(values);
    if (res.ok) return opts.onSuccess?.(res.data);

    const { error } = res;
    const fields = Object.entries(error.fieldErrors ?? {});
    for (const [path, errs] of fields) {
      form.setError(path as Path<z.infer<S>>, { type: 'server', message: errs[0].message }); // under the field
    }
    if (fields.length) form.setFocus(fields[0][0] as Path<z.infer<S>>);                   // jump to first error

    switch (error.kind) {
      case 'unauthenticated': return reauth.open({ onSuccess: () => onSubmit() });         // keep data, retry
      case 'validation':
      case 'business_rule':
      case 'conflict':
      case 'forbidden':
      case 'rate_limited':    if (!fields.length || error.formErrors?.length) setFormError(error); return;
      default:                toast.error(error.message, { description: `Reference: ${error.requestId}` });
    }
  });

  return { form, onSubmit, formError, isSubmitting: form.formState.isSubmitting };
}
```
```tsx
// Usage: every form looks like this
const { form, onSubmit, formError, isSubmitting } = useActionForm(CreateUserInput, createUserAction);

<Form {...form}>
  <form onSubmit={onSubmit} noValidate>
    <FormErrorAlert error={formError} />                 {/* top-of-form alert (role="alert") */}
    <FormField name="email" control={form.control} render={({ field }) => (
      <FormItem>
        <FormLabel>Email</FormLabel>
        <FormControl><Input type="email" {...field} /></FormControl>
        <FormMessage />                                   {/* ← field error shows HERE */}
      </FormItem>
    )} />
    <SubmitButton pending={isSubmitting}>Create user</SubmitButton>
  </form>
</Form>
```
shadcn's `FormControl` / `FormMessage` wire up `aria-invalid` and `aria-describedby` automatically, so screen readers announce the error for that field.

### 5C.5 Where each error appears (the rule table)
| Error | Example | Shown where |
|---|---|---|
| Field validation (client) | "Enter a valid email address." | **Under the field**, on blur and on submit |
| Field validation (server re-check) | Same Zod rules, different source | **Under the same field** (same message) |
| **Business rule tied to a field** | "An account with this email already exists." | **Under that field** |
| **Error in a list row** | "Only 3 left in stock." on row 3 | **Under that row's input** (`items.2.quantity`) |
| Business rule not tied to a field | "This order has already shipped…" | **Alert at the top of the form** |
| Conflict (someone else edited) | "Someone else updated this order…" | Form alert **with a Reload button**. Form data kept |
| Session expired | | **Re-login dialog**, form data kept, auto-retry |
| Forbidden | "You don't have permission…" | Form alert (fallback; the button should be hidden) |
| Rate limited | "Try again in 30 seconds." | Form alert with countdown, submit disabled |
| External service / unexpected | "Something went wrong…" | **Toast** with `Reference: <requestId>`. Form stays filled |
| Page-level (loading a page) | Not found / forbidden / crash | `not-found.tsx` / 403 page / `error.tsx` with retry + reference |

**UX rules**
- **Never clear the form on error.**
- **Focus the first invalid field** on submit. Long forms (> 6 fields) also show a summary with links to each field.
- **Messages say what to do**, not what went wrong internally. No codes, stack traces or SQL errors on screen.
- Errors clear as soon as the user fixes the field (`mode: 'onTouched'`).

### 5C.6 Logging per error kind
| Kind | Log level | Extra |
|---|---|---|
| validation, business_rule, not_found | `info` | Code only, no input values (could contain PII) |
| unauthenticated, forbidden, rate_limited | `warn` | + audit log entry for forbidden |
| conflict | `info` | Entity + version |
| external | `warn` | Service name, latency, status |
| unexpected | `error` | Full stack + `requestId`. Alert in prod |

### 5C.7 Enforcement
| Rule | Blocked by |
|---|---|
| Server actions must return `ActionResult<T>` | Type: a `defineAction()` helper wraps every action (auth + Zod + `toAppError` + requestId) |
| No raw `error.message` shown in UI | Lint: `FormErrorAlert` / `toast` only accept `AppErrorDTO` |
| Every error code has a message | TypeScript (`ErrorCode = keyof ERROR_MESSAGES`) |
| Forms use `useActionForm` | Lint rule + `/add-form` generator |
| Field paths match the schema | Type-checked `Path<z.infer<S>>` |

---

## 5D. Backend implementation patterns ✅ verified

These are the building blocks the template ships with. All of them run in `prototypes/db-patterns`.

### 5D.1 Unit of Work with AsyncLocalStorage
The current transaction travels **implicitly** through async calls, so repositories don't need a `tx` parameter and use cases stay clean.
```ts
const txStore = new AsyncLocalStorage<{ tx: Tx; afterCommit: Array<() => Promise<void>> }>();
export const exec = (): Executor => txStore.getStore()?.tx ?? db;     // repositories always call exec()

export class DrizzleUnitOfWork implements UnitOfWork {
  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (txStore.getStore()) return fn();                                 // nested → join the outer transaction
    const afterCommit: Array<() => Promise<void>> = [];
    let out!: T;
    try {
      await db.transaction(async (tx) => {
        out = await txStore.run({ tx, afterCommit }, fn);
        if (isErrResult(out)) tx.rollback();                              // business failure → ROLLBACK
      });
    } catch (e) {
      if (e instanceof TransactionRollbackError) return out;              // rolled back on purpose
      throw e;
    }
    for (const cb of afterCommit) await cb();                             // emails/events only after COMMIT
    return out;
  }
  afterCommit(cb: () => Promise<void>) { /* queue if inside a tx, else run now */ }
}
```
**Verified:**
- A use case that returns `err(...)` after writing → the write is **rolled back** and the use case still gets its error result.
- An `afterCommit` email is **not sent** after a rollback and **is sent** after a commit.

### 5D.2 Repository: aggregate load + save with optimistic lock
```ts
async save(o: OrderAggregate, actorId: string) {
  const updated = await exec().update(orders)
    .set({ status: o.status, totalMinor: o.totalMinor, version: sql`${orders.version} + 1`,
           updatedAt: new Date(), updatedBy: actorId })
    .where(and(eq(orders.id, o.id), eq(orders.version, o.version)))
    .returning({ version: orders.version });
  if (updated.length === 0) throw new Conflict('order');        // someone else saved first
  o.version = updated[0].version;
  // Owned children: replace strategy (fine for small aggregates). All inside the UoW transaction.
  await exec().delete(orderItems).where(eq(orderItems.orderId, o.id));
  if (o.items.length) await exec().insert(orderItems).values(o.items.map((i, position) => ({ ...i, orderId: o.id, position })));
}
```
- **Load** an aggregate with its children in **1 query** (relational API). **Save** = 3 statements ✅ measured.
- **Mappers** in the adapter convert rows ↔ domain entities, so DB column names never reach `core`.
- For large child collections, switch the replace strategy to diff-based upserts. Only the adapter changes.

### 5D.3 Request context and query counting
```ts
type RequestCtx = { requestId: string; actorId?: string; queryCount: number; startedAt: number };
export const requestContext = new AsyncLocalStorage<RequestCtx>();

const db = drizzle({ client, schema,
  logger: { logQuery() { const ctx = requestContext.getStore(); if (ctx) ctx.queryCount++; } } });
```
- `defineAction()` / the route handler wrapper starts the context, so every log line gets `requestId`, `queryCount` and `durationMs` for free. Dev mode warns when a request runs more than 3 queries.
- ⚠️ **Gotcha found while verifying:** Drizzle queries are **lazy**: they run when awaited, not when built. Code that measures or scopes them must `await` **inside** the context (`ctx.run(ctx, async () => await fn())`).

### 5D.4 Testing helpers
```ts
const { result, queries } = await countQueries(() => listOrders.execute(actor, { limit: 20 }));
expect(queries).toBe(1);
```
Use-case unit tests use **in-memory adapters** (no DB at all). Adapter tests use **PGlite** (real SQL, no Docker).

---

## 6. Database access: ORM or raw SQL? (D-10, ✅ LOCKED: Drizzle)

### The options
| Option | What it is | Speed vs raw SQL | Type safety | Migrations | Verdict |
|---|---|---|---|---|---|
| **Raw SQL** (`pg` + hand-written SQL) | You write every query | Baseline (fastest) | ❌ Manual types, manual row mapping | ❌ Separate tool needed | Max control, slow to build, easy to make injection/typing mistakes |
| **Kysely** | Type-safe SQL query builder | Very close to raw | ✅ Strong | ⚠️ Basic. Types generated from DB | Excellent, but no schema-in-code and no nested relational queries |
| **Drizzle** | SQL-like query builder + schema-in-code + optional relational API | Very close to raw (thin layer, tiny bundle) | ✅ Strong | ✅ `drizzle-kit` | **Recommended** |
| **Prisma 7/8** | Full ORM with its own schema language | Noticeably slower, heavier, slower cold starts | ✅ Strong | ✅ Good | Hides SQL. Heavier on serverless. Major version churn (v8 still RC) |

**What the research says** (blog benchmarks, not lab-grade):
- Drizzle and Kysely land **close to raw `pg`**. Reported gaps range from **~0.2 ms per simple query** to **~10%** on heavier loads.
- Prisma is consistently the slowest and heaviest, with larger bundles and slower cold starts. That matters on Vercel, where functions start cold.
- Drizzle's relational queries compile to **one SQL statement** on Postgres (lateral joins + JSON aggregation), so nested data doesn't cause N+1.

### The key insight: the ORM is not what makes apps slow
ORM overhead is **sub-millisecond**. Apps are slow because of:
1. **Too many round trips** (N+1, chained calls). Each costs **1–50 ms** depending on network distance.
2. **Missing indexes**: a full table scan can cost **100–10,000 ms**.
3. **Over-fetching** (`SELECT *`, unbounded lists).
4. **DB far from the app**: Vercel region ≠ DB region adds latency to *every* query.

Picking raw SQL over Drizzle saves ~0.2 ms. Fixing one N+1 saves 50–500 ms. **We optimize the things that matter and enforce them (section 7).**

### Decision (LOCKED): Drizzle, with three tiers of usage
| Use case | Use | Why |
|---|---|---|
| **Writes and simple CRUD** | Drizzle query builder (`insert`, `update`, `select ... where`) | Type-safe, readable, fast |
| **Screen read models** (lists, details with relations) | Drizzle `select` with explicit `join`s, or the relational API (`db.query.x.findMany({ with })`), which is one statement | One query per screen, only needed columns |
| **Complex reports** (CTEs, window functions, heavy aggregations) | **Typed raw SQL** via Drizzle's `sql` template: `db.execute(sql<RowType>\`...\`)` | Full SQL power and still parameterized (safe) |

**Hard rules**
- **Never build SQL by string concatenation.** Always use the `sql` template, which parameterizes values.
- **All SQL lives in `packages/adapters/db-postgres`.** Nowhere else.
- In dev, the **Drizzle logger prints every query**, so you see exactly what runs.
- Key queries are checked with `EXPLAIN ANALYZE` during development.
- **Version:** pin Drizzle stable (`0.45.x`) now and upgrade to **1.0** (currently RC) when it ships. Because of the adapter isolation, that upgrade touches only `db-postgres`.

### Escape hatch
If a read path is ever proven hot by profiling, its adapter can switch to hand-written `pg` SQL **without changing the port or the use case**. That's the hexagonal benefit: we never trade architecture for performance.

### Connection handling (works on Vercel and on any server)
- `DATABASE_URL` points to a **pooled** connection (e.g. Neon's PgBouncer endpoint). A separate **direct** URL is used for migrations only.
- App-side pool stays **small (max 1–5 per instance)**. The managed pooler does the heavy lifting.
- **App and DB in the same region** (e.g. Vercel function region = DB region). This is the single biggest latency win.

---

## 7. Performance rules: API and DB access (D-21). THE MOST IMPORTANT SECTION

### How hexagonal and "one query" fit together: CQRS-lite
A common mistake is to build every screen by calling several repositories (`getUser`, then `getOrders`, then `getItems` for each order). That causes **N+1 queries**.

We split the paths:
- **Write side (commands):** repositories load and save **aggregates** with business rules.
- **Read side (queries):** a **read-model port** returns exactly the DTO the screen needs, built by **one optimized SQL query**.

```ts
// Port (core): shaped by the screen, not by tables
export interface OrderListReadModel {
  list(params: { customerId: string; cursor?: string; limit: number }): Promise<Page<OrderListItemDto>>;
}
```

### ❌ Bad: N+1 calls and multiple round trips
```ts
const orders = await orderRepo.findByCustomer(customerId);          // 1 query
for (const o of orders) {
  o.items = await itemRepo.findByOrder(o.id);                       // N queries
  o.customer = await customerRepo.findById(o.customerId);           // N more queries
}
// 20 orders = 41 DB round trips
```

### ✅ Good: one query that returns exactly what the screen needs
```ts
// packages/adapters/db-postgres/src/orders/order-list-read-model.ts
const rows = await db
  .select({
    id: orders.id,
    number: orders.number,
    status: orders.status,
    total: orders.totalCents,
    customerName: customers.name,
    itemCount: sql<number>`count(${orderItems.id})::int`,
  })
  .from(orders)
  .innerJoin(customers, eq(customers.id, orders.customerId))
  .leftJoin(orderItems, eq(orderItems.orderId, orders.id))
  .where(and(eq(orders.customerId, customerId), cursor ? lt(orders.createdAt, cursor) : undefined))
  .groupBy(orders.id, customers.name)
  .orderBy(desc(orders.createdAt))
  .limit(limit + 1);
// 1 round trip, whatever the page size
```

### The full rule list
| # | Rule | Enforced by |
|---|---|---|
| P1 | **Max 1 DB query per read use case** (max 3 per write use case, inside one transaction) | Integration test asserts query count per use case. Dev logs warn when a request makes more than 3 queries |
| P2 | **No DB calls inside loops** | ESLint `no-await-in-loop` + custom rule on repository calls |
| P3 | **No `SELECT *`.** Select only the columns the DTO needs | Read-model pattern + review |
| P4 | **Independent I/O runs in parallel** with `Promise.all`, never one `await` after another | ESLint + review |
| P5 | **No request waterfalls in React**: start fetches at the top and stream with `<Suspense>` | Review |
| P6 | **Pagination is required** on every list. **Keyset (cursor)** pagination, not `OFFSET`, for large tables | Read-model port signature requires `limit` |
| P7 | **Every `WHERE` / `JOIN` / `ORDER BY` column has an index**, checked with `EXPLAIN ANALYZE` for key queries | Migration review checklist |
| P8 | **Batch writes** (`insert ... values (...), (...)`), never inserts in a loop | Review |
| P9 | **Cache deliberately**: Next.js `"use cache"` for shared data, with tag-based invalidation on writes | Review |
| P10 | **Small connection pool + managed pooler**, app and DB in the same region | Config |
| P11 | **Timeouts everywhere**: DB statement timeout 5s, external HTTP timeout 10s, with retries + backoff for idempotent calls only | Adapter base class |
| P12 | **Slow work doesn't block the request**: anything over ~2s goes behind a `JobQueue` port. The demo adapter runs it in-process. The real queue is decided later | Architecture rule |
| P13 | **API latency budget**: p95 < 300 ms for reads, < 500 ms for writes | Load test before go-live |

---

## 8. Database engineering standards (D-22)

> Every pattern marked **✅ verified** runs in `prototypes/db-patterns` against real Postgres (PGlite), and its checks pass.

### 8.1 Schema design rules
| Topic | Rule | Why |
|---|---|---|
| Names | `snake_case`, plural tables (`order_items`), singular columns | Postgres convention, no quoting |
| Primary key | `id uuid` = **UUID v7**, generated in the app via the `IdGenerator` port | Time-ordered (index-friendly, unlike random v4). The entity has an ID before insert. No guessable sequential IDs in URLs |
| Human-friendly IDs | Separate unique column (`number = 'ORD-1042'`) | Show these to users, never the UUID |
| Timestamps | `created_at`, `updated_at` as **`timestamptz`** on every table | Always UTC, no timezone bugs |
| Date-only values | `date` (birthday, due date) | Not a timestamp at midnight |
| Audit | `created_by`, `updated_by` (uuid of the actor) on business tables | Who changed what |
| Concurrency | `version integer` on aggregate root tables | Optimistic locking (8.10) |
| Text | `text` + `CHECK (char_length(x) <= n)` when a limit matters | Same speed as `varchar(n)`, easier to change |
| Money | `integer`/`bigint` in **minor units** (`total_minor`) + `currency char(3)` | No float rounding errors |
| Rates, percentages | `numeric(p,s)` | Exact decimals |
| Status / type fields | `text` + `CHECK (status IN (...))`, typed with Drizzle `text({ enum: [...] })` | Postgres `ENUM` types are hard to change (can't remove values). CHECK is easy to migrate |
| Booleans | `boolean NOT NULL DEFAULT false` | No 3-state booleans by accident |
| Nullability | `NOT NULL` by default. Nullable only when "unknown" is a real business state | Fewer null checks, safer code |
| Normalization | 3NF by default. Denormalize **only** for a measured read problem, and document it | Correctness first |

### 8.2 Relationships and constraints: the DB is the last line of defense
- **Every relationship has a foreign key.** No "logical" FKs that only exist in code.
- **`ON DELETE` policy:**
  - `RESTRICT` (default): can't delete a customer who has orders.
  - `CASCADE`: **only for owned children** (order → order_items).
  - `SET NULL`: optional links (task → assignee).
- **Postgres does NOT auto-index foreign keys.** Every FK column gets an index (checked in CI by the `db:check` script). Missing FK indexes cause slow joins and slow deletes.
- **Unique rules in the DB**, including case-insensitive ones: `CREATE UNIQUE INDEX customers_email_uq ON customers (lower(email))` ✅ verified.
- **`CHECK` constraints** for simple invariants: `quantity > 0`, `price_minor >= 0`, `status IN (...)` ✅ verified.
- Business rules still live in the domain. Constraints are a safety net that catches bugs, races and manual SQL.

### 8.3 Deletes: hard delete by default
| Data | Policy |
|---|---|
| Most business data | **Hard delete** + a row in `audit_log` (who, when, a snapshot of what was deleted) |
| User-recoverable data ("trash", "restore") | Soft delete: `deleted_at timestamptz`. Read models filter it, and unique indexes become **partial**: `... WHERE deleted_at IS NULL` |
| Legal/compliance retention | Move to an archive table or schema, out of hot tables |

Soft delete everywhere "just in case" is **blocked**: it slows every query and causes unique-constraint bugs.

### 8.4 JSONB: when and when not
- ✅ **Use for:** user settings, extensible attributes that differ per record, snapshots of external payloads (webhook bodies, LLM responses), and audit before/after.
- ❌ **Don't use for:** anything you join on, filter on often, or that has a fixed structure. Those are columns.
- The JSON shape is **validated with Zod in the adapter**, on read and on write.
- If you must filter inside JSONB, add a **GIN** or expression index, and consider promoting the field to a real column.

### 8.5 Indexing strategy
**Rules**
1. **Every FK column is indexed.**
2. **Index every list query's `WHERE + ORDER BY`** with **one composite index**, in this order: **equality columns → sort columns → range columns**.
   Example ✅ verified: list a customer's orders newest first → `(customer_id, created_at DESC, id DESC)`.
3. **Partial indexes** for hot subsets: `CREATE INDEX ... ON orders (created_at) WHERE status = 'pending'`.
4. **Covering indexes** (`INCLUDE (...)`) for very hot list queries, which lets Postgres use an index-only scan.
5. **Expression indexes** to match the query: `lower(email)`.
6. **Search:** `pg_trgm` GIN index for `ILIKE '%term%'`, and full-text (`tsvector` + GIN) for document search.
7. **AI / embeddings:** `pgvector` with an **HNSW** index.
8. **Don't over-index.** Every index slows writes. Unused indexes are removed (checked via `pg_stat_user_indexes`).
9. **Naming:** `<table>_<columns>_idx`, `<table>_<columns>_uq`, `<table>_<rule>_ck`.

**Verify with `EXPLAIN ANALYZE` on realistic data volumes.**
> ✅ Lesson from the prototype: on a 25-row table the planner added a needless sort step. On 50,000 rows with fresh statistics (`ANALYZE`), the same index gave a clean index-only scan with no sort. **Never judge a query plan on tiny demo data.** The seed script can generate a large dataset (`pnpm db:seed --large`) for this.

### 8.6 Migrations workflow
```
edit schema.ts ─► pnpm db:generate ─► review the SQL file ─► commit ─► CI applies it to a fresh DB + runs tests
                  (drizzle-kit generate)                              ─► deploy step runs pnpm db:migrate (direct URL)
```
| Rule | Why |
|---|---|
| **Generated SQL files are committed and reviewed** like code | You see exactly what will run on production |
| `drizzle-kit push` **only on a local throwaway DB** | Push has no history and no review step |
| **Never edit a migration that has been applied** anywhere shared | Environments drift apart |
| Migrations use the **direct (unpooled) URL** | DDL through a pooler can misbehave |
| **Forward-fix, not rollback**: a bad migration is fixed by a new migration | Down-migrations are rarely tested and lose data |
| **Seed data is separate** from migrations (`db:seed`) | Prod never gets demo data |

**Zero-downtime changes: expand → migrate → contract** (needed once real users exist):
| Change | Safe way |
|---|---|
| Rename a column | Add the new column → write to both → backfill → read from the new one → drop the old one in a later release |
| Add `NOT NULL` column to a big table | Add it nullable with a default → backfill in batches → add `NOT NULL` |
| Add an index to a big table | `CREATE INDEX CONCURRENTLY` (hand-edit the generated file. It can't run inside a transaction) |
| Change a column type | New column + backfill, never an in-place `ALTER TYPE` on big tables |
| Drop a column | Remove all code usage first, deploy, then drop |

**Neon branching for previews:** each Vercel preview deployment can get its **own database branch** (a copy-on-write clone), so demos and PR previews never share or break data.

### 8.7 Query patterns ✅ verified (`prototypes/db-patterns/adapters.ts`)
**List screen: 1 query, keyset pagination**
```ts
const rows = await exec()
  .select({
    id: orders.id, number: orders.number, status: orders.status,
    totalMinor: orders.totalMinor, createdAt: orders.createdAt,
    customerName: customers.name,
    itemCount: sql<number>`(select count(*)::int from ${orderItems} where ${orderItems.orderId} = ${orders.id})`,
  })
  .from(orders)
  .innerJoin(customers, eq(customers.id, orders.customerId))
  .where(and(
    eq(orders.customerId, customerId),
    cursor ? sql`(${orders.createdAt}, ${orders.id}) < (${cursor.createdAt}::timestamptz, ${cursor.id}::uuid)` : undefined,
  ))
  .orderBy(desc(orders.createdAt), desc(orders.id))
  .limit(limit + 1);                       // +1 tells us if there's a next page without COUNT(*)
```
- The **row comparison `(created_at, id) < (…)`** is a stable cursor (ties broken by `id`) and runs as an **index condition**.
- **Avoid `COUNT(*)` on big tables** for "page X of Y". Use "Load more" or next/previous. If a total is truly needed, cache it or use an estimate.

**Detail screen with nested data: 1 query** (Drizzle relational API → one SQL statement with lateral joins)
```ts
db.query.orders.findFirst({
  where: (o, { eq }) => eq(o.id, id),
  columns: { id: true, number: true, status: true, totalMinor: true, currency: true, createdAt: true },
  with: {
    customer: { columns: { name: true, email: true } },
    items: {
      columns: { quantity: true, unitPriceMinor: true },
      orderBy: (i, { asc }) => [asc(i.position)],
      with: { product: { columns: { name: true } } },
    },
  },
});
```
**Measured:** the same list page built the naive way (loop + per-row queries) = **21 queries**. The pattern above = **1 query**.

**Other patterns**
| Need | Pattern |
|---|---|
| "Does it exist?" | `select exists(...)`, never `count(*) > 0` |
| Insert or update | `.onConflictDoUpdate({ target, set })` (one atomic statement) |
| Bulk insert | One `insert(...).values([...])` per table (chunks of ~1,000 rows) ✅ used in the seed |
| Atomic counters / stock | `UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING stock`. 0 rows means "insufficient stock". No read-then-write race |
| Reports (totals, rankings, running sums) | `sql` template with CTEs + window functions, in a read model |
| Top-N per group (latest 3 orders per customer) | `LATERAL` subquery |
| Large exports | Stream with a server-side cursor, in batches. Never load everything into memory |

### 8.8 Transactions and locking
- Isolation: Postgres default **READ COMMITTED**. Use `SERIALIZABLE` only for rare, documented cases (with retry).
- **Keep transactions short.** **No external HTTP calls (email, payment, LLM) inside a transaction.** Use `afterCommit` or an outbox.
- **Optimistic locking by default** (`version` column) ✅ verified: a stale second save → `Conflict` → the UI shows "Someone else updated this, reload".
- **Pessimistic locking** (`SELECT … FOR UPDATE`) only when many writers hit the same row (queues, counters), and always lock rows in a consistent order to avoid deadlocks.
- **Timeouts at the DB role level:** `statement_timeout = 5s`, `lock_timeout = 2s`, `idle_in_transaction_session_timeout = 10s`.

### 8.9 Standard tables (created by the template)
```sql
-- Who did what (sensitive actions, deletes, permission changes)
audit_log (id uuid pk, actor_id uuid, action text, entity_type text, entity_id uuid,
           before jsonb, after jsonb, request_id text, created_at timestamptz)
  index (entity_type, entity_id, created_at desc)

-- Reliable side effects in prod (transactional outbox)
outbox_events (id uuid pk, aggregate_type text, aggregate_id uuid, event_type text, payload jsonb,
               occurred_at timestamptz, processed_at timestamptz null, attempts int default 0, last_error text)
  partial index (occurred_at) where processed_at is null

-- Safe retries for POST requests
idempotency_keys (actor_id uuid, key text, request_hash text, response jsonb, status int,
                  created_at timestamptz, expires_at timestamptz, primary key (actor_id, key))
```

### 8.10 Database security
- **Separate DB roles:** `app_user` (read/write data only, no DDL), `migrator` (DDL, used only by the migrate step), `readonly` (reporting). The app never connects as the owner/superuser.
- **Parameterized queries only.** Drizzle does this, including the `sql` template. String concatenation is blocked.
- **Row-Level Security (RLS)** is reserved for multi-tenancy later. The `Actor` already carries `orgId?`.
- **PII columns are marked** in the schema (comment + a `pii` list) so logs and exports can mask them. Highly sensitive fields (national IDs, tokens) are encrypted in the app before storage.
- **Backups / point-in-time restore** come from the managed provider (Neon) and are tested before go-live.
- **Demo databases contain only synthetic seed data.** Never real client data.

### 8.11 Testing the database layer
| Test | Tool | What it proves |
|---|---|---|
| Adapter tests (repositories, read models) | **PGlite**: real Postgres in WASM, runs in milliseconds, **no Docker** ✅ used by the prototype | SQL is correct, constraints fire, mapping works |
| **Query-count assertions** | `countQueries()` helper ✅ verified | Each read use case = 1 query, each write ≤ 3 statements |
| Contract tests | Same suite runs against every adapter of a port | Swapping adapters is safe |
| Full-fidelity integration (CI, pre-merge) | Real Postgres (same major version as prod) via Testcontainers or a Neon branch | Extensions, performance, migrations from zero |
| Migration test | CI applies all migrations to an empty DB, then seeds | Migrations always work from scratch |

### 8.12 Database observability
- **Query count + duration per request** in logs (from the Drizzle logger hook).
- **Slow query log:** anything over 200 ms is logged with its normalized SQL (no parameter values, which may contain PII).
- **`pg_stat_statements`** reviewed before go-live: top queries by total time, plus the missing-index and unused-index reports.

---

## 9. Security and configuration (D-23)

- **Env vars validated at startup** with Zod (`packages/config/env.ts`). The app refuses to boot if anything is missing.
- **Secrets** live only in the host's env settings (Vercel project env for demos). `.env.example` in git has placeholders only, like `DATABASE_URL=[REDACTED]`.
- **Only `NEXT_PUBLIC_*`** vars reach the browser. Anything else imported client-side fails the build (`server-only`).
- **AuthZ in use cases**, not only in middleware. Every use case receives the acting user and checks permissions.
- **Server actions** validate input with Zod and check auth, the same as any public API endpoint.
- **Security headers:** CSP, HSTS, X-Frame-Options via `next.config`.
- **Dependency scanning:** `pnpm audit` + Dependabot + CodeQL in CI.
- **Rate limiting** on auth and expensive endpoints, behind a `RateLimiter` port.

---

## 10. Observability (D-24)
- **Structured JSON logs** (pino) with a `requestId` on every line. No `console.log` (ESLint blocks it).
- **Per-request query count** logged in dev, so N+1 is visible immediately.
- **Health endpoints:** `/api/health/live` and `/api/health/ready` (the ready check covers the DB).
- OpenTelemetry hooks stay ready (`instrumentation.ts`). The exporter is chosen at prod time.

---

## 11. Testing strategy (D-25)
| Level | What | Tool | Speed |
|---|---|---|---|
| Unit | Domain + use cases with **in-memory adapters** (no mocks library needed) | Vitest | ms |
| Integration | Adapters against **real Postgres**: PGlite (fast, no Docker) + Testcontainers/Neon branch in CI, incl. **query-count assertions** | Vitest + PGlite | seconds |
| Contract | The same test suite runs against every adapter of a port | Vitest | seconds |
| E2E | Key user journeys on **mobile + desktop** viewports, plus an axe accessibility check | Playwright | minutes |

Coverage target: **80% on `packages/core`**. UI is covered by E2E, not snapshot tests.

---

## 12. How we "block" bad practices (enforcement)

| Bad practice | Blocked by | When |
|---|---|---|
| Business logic importing Next/Drizzle/vendor SDKs | `eslint-plugin-boundaries` + `dependency-cruiser` | Editor, pre-commit, CI |
| SQL outside `db-postgres` / string-built SQL | Boundaries rule + custom lint rule | Editor, CI |
| File > 300 lines | ESLint `max-lines` | Editor, pre-commit, CI |
| N+1 / too many queries | Query-count assertions in integration tests + dev warning | CI |
| DB calls in loops | ESLint `no-await-in-loop` | Editor, CI |
| `console.log`, `any` type | ESLint + TS strict | Editor, CI |
| Secrets in code | gitleaks | Pre-commit, CI |
| Unformatted code | Prettier | Pre-commit |
| Slow pages / big bundles | Lighthouse CI budgets | CI |
| Accessibility issues | jsx-a11y + axe | Editor, CI |
| AI tools ignoring rules | `CLAUDE.md` + project commands (`/new-feature`, `/add-entity`, `/add-page`) + hooks that run lint/tests after each edit | While coding |

---

## 13. POC → Production conversion checklist (code side)
- [ ] Swap `auth-mock` → real auth adapter in the composition root config
- [ ] Swap other mock adapters (email, storage, payments, LLM, job queue) → real adapters
- [ ] Remove the seed/demo data script from the prod pipeline
- [ ] Review indexes with `EXPLAIN ANALYZE` on production-sized data
- [ ] Run a load test (k6) against the p95 budgets
- [ ] Run a security scan (OWASP ZAP baseline) + dependency audit
- [ ] Choose a hosting target and deploy (infra standards will be a separate document)

Because the code structure is already production-grade, **no refactoring step is on this list.**

---

## 14. Sharing the stack across NULogic (D-30)

**Goal:** anyone at NULogic, from a sales or management person to a senior engineer, can create a well-architected app from this stack, and every app keeps getting improvements.

### 14.1 What gets shared: five assets
| # | Asset | What it is | Who uses it |
|---|---|---|---|
| 1 | **Template repo** `nulogic/app-template` | The monorepo: standards, theme, auth, error handling, DB patterns, CI, Renovate, plus **one complete example feature** to copy from. Marked as a GitHub *template repository* | Everyone (usually through #4) |
| 2 | **Shared packages** `@nulogic/*` (private GitHub Packages, semver) | `@nulogic/ui` (theme + components), `@nulogic/eslint-config`, `@nulogic/tsconfig`, `@nulogic/core-kernel` (Result, errors, Actor, UnitOfWork ports), `@nulogic/testing` (countQueries, PGlite helpers), `@nulogic/renovate-config` | Every app, as normal dependencies, so fixes arrive via Renovate |
| 3 | **Reusable CI workflows** `nulogic/.github` | `ci.yml`, `freshness.yml`, `preview.yml` called with `uses: nulogic/.github/.github/workflows/ci.yml@v1` | Every app. CI improvements reach all apps at once |
| 4 | **NULogic App Builder**: a Claude plugin, published in NULogic's Claude organization library | Skills that turn plain-English requests into code that follows these standards (14.3) | **Non-technical builders** and developers |
| 5 | **Guides** | This standards doc + "Your first POC in an hour" + Demo playbook + POC → Production playbook | Everyone |

### 14.2 Two ways to start an app
| Who | How | What happens |
|---|---|---|
| **Non-technical** (sales, management, PMs) | In Claude: `/nulogic:new-app` and answer a few questions (app name, client, brand color, logo) | Claude creates the repo from the template, generates the client theme, connects the demo DB, seeds data and gives back a preview link |
| **Developers** | `pnpm create @nulogic/app acme-loyalty`, or GitHub → "Use this template" | Same result, from the terminal |

Both paths run the **same scaffolder** (`@nulogic/create-app`), so the result is identical:
1. Copy the template at the latest **release tag** and rename it.
2. Generate the client theme from one brand color (`theme:create`) + logo, and run the contrast check.
3. Write the stamp `.nulogic/template.json` (template version, creation date, owner).
4. Create the GitHub repo in the NULogic org, with branch protection + required CI.
5. Link a Vercel project + Neon database (preview branches on).
6. Install, migrate, seed demo data, and run the full check suite once.

### 14.3 The NULogic App Builder plugin (what makes it usable by anyone)
| Skill | The user says | Claude does (inside the rules) |
|---|---|---|
| `/nulogic:new-app` | "New demo for Acme, loyalty program, brand color #0F766E" | Scaffolds the app (14.2) |
| `/nulogic:add-feature` | "Customers can see their points; admins approve redemptions" | Domain + use cases + permissions + read models (1 query) + migration + pages + forms + tests |
| `/nulogic:add-page` | "A dashboard with points this month and a chart" | Page with loading/empty/error states, mobile-first, theme tokens only |
| `/nulogic:add-entity` | "Add Reward with name, cost, stock" | Schema + migration + repository + mappers + seed data |
| `/nulogic:add-form` | "A form to redeem a reward" | Zod contract + server action + `useActionForm` + field-level errors |
| `/nulogic:client-theme` | "Use Acme's colors and logo" | New theme file + contrast check |
| `/nulogic:demo-check` | "Is it ready for the client meeting?" | Runs all checks, mobile screenshots, demo banner, seed reset, no real data |
| `/nulogic:prod-ready` | "Client signed. What's needed for production?" | Walks the conversion checklist (section 13), swaps adapters, and lists the remaining work for the dev team |

Backed by the template's `CLAUDE.md` (architecture rules) and **hooks** that run lint + typecheck after every edit, so mistakes are caught while Claude is still working, not later.

### 14.4 The journey: idea → client demo → production
```
1. Sales/manager: "/nulogic:new-app" ──► repo + preview URL in minutes
2. Describe features in plain English ──► add-feature / add-page / add-form (CI keeps it clean)
3. "/nulogic:demo-check" ──► quick tech review (14.6) ──► share the preview URL; switch personas live in the demo
4. Client signs ──► hand the SAME repo to the dev team
5. "/nulogic:prod-ready" ──► swap mock adapters for real ones, load test, security scan ──► production
   (no re-architecture: the POC already follows these standards)
```

### 14.5 Accounts and cost
| Service | Need | Note |
|---|---|---|
| GitHub org | Template, packages (GitHub Packages), reusable workflows | Already have |
| Claude (Team/Enterprise) | Org plugin library for the App Builder | Admin enables Skills + Cowork, then publishes the plugin in Organization settings |
| **Vercel** | **Pro team** for client demos | ⚠️ **Vercel Hobby (free) is for non-commercial personal use only.** Client demos are commercial, so we need **Pro: $20/month per developer seat**. Viewer seats are free (people who only open previews) |
| Neon | Demo databases | Free tier per demo. Paid only for production apps |

### 14.6 Governance (so it stays good)
| Topic | How |
|---|---|
| **Ownership** | A small "Stack owners" group (2–3 senior engineers) owns the template, packages, plugin and this doc (`CODEOWNERS`) |
| **Changing a standard** | Pull request + short decision record (`docs/adr/NNNN-title.md`), reviewed in the monthly upgrade review |
| **Releases** | Template + packages use semver tags with a changelog + upgrade notes. Apps pick up packages via Renovate |
| **Before a client sees a demo** | 15-minute tech review by any developer: `demo-check` green, mock-auth banner on, synthetic data only, no secrets in the repo |
| **Feedback** | One Slack channel + GitHub issues on the template repo |
| **Adoption tracking** | Search the org for `.nulogic/template.json` → list of apps, owners and template versions (a small dashboard) |
| **Training** | 1-hour onboarding: build a sample POC end to end with the App Builder |

### 14.7 Rollout plan
| Phase | Deliverable |
|---|---|
| 1. Foundation | Template repo with one example feature, CI, Renovate, theme, auth mock, error handling, DB patterns (from `prototypes/`) |
| 2. Shared packages | `@nulogic/ui`, configs, core-kernel, testing on GitHub Packages |
| 3. App Builder plugin | Skills from 14.3 + `CLAUDE.md` + hooks; published to the org library |
| 4. Pilot | 2–3 people (one non-technical) each build a real POC; fix the friction |
| 5. Launch | Guides, onboarding session, Slack channel, adoption dashboard |

---

## 15. Open decisions
1. ~~D-10 DB access~~ ✅ LOCKED: Drizzle + typed raw SQL for complex reads.
2. ~~D-11 Demo database~~ ✅ LOCKED: Neon.
3. ~~Multi-tenancy~~ ✅ LOCKED: single client per POC. Ports are designed so tenant support can be added later without changing business logic.

---

### Research sources (ORM / DB)
- [Drizzle vs Prisma vs Kysely in 2026 (DEV)](https://dev.to/guang_diyuzhi_74b0fec2c09/drizzle-vs-prisma-vs-kysely-in-2026-typescript-orms-compared-2aec)
- [Drizzle vs Kysely vs Prisma (Kanopy Labs)](https://kanopylabs.com/blog/drizzle-vs-kysely-vs-prisma)
- [Drizzle vs Prisma 2026 benchmarks (fabwaseem)](https://fabwaseem.com/blog/drizzle-vs-prisma)
- [Drizzle v0.28 release: relational queries = one SQL statement](https://orm.drizzle.team/docs/latest-releases/drizzle-orm-v0280)
- [Single vs multiple queries benchmark (webNeat)](https://github.com/webNeat/sql-single-vs-multiple-queries)
- [Drizzle relational queries v2 docs](https://orm.drizzle.team/docs/rqb-v2)
- [Neon: connection methods on Vercel](https://neon.com/docs/guides/vercel-connection-methods)
- [Neon: serverless connection pooling](https://neon.com/docs/guides/serverless-connection-pooling)
- [Vercel KB: connection pooling with functions](https://vercel.com/kb/guide/connection-pooling-with-functions)

---

## Appendix A: Lessons from building the template (verified 3 Dec 2026)

These came up while building the reference app. Each one is fixed in the template, and the fix is the standard.

| # | Problem | Standard |
|---|---|---|
| A1 | `instanceof DomainError` failed in Server Actions: Next can load a package once per server layer, and the container singleton crosses layers. | Detect domain errors with `isDomainError()`, a `Symbol.for` brand. Don't use `instanceof` across package boundaries. |
| A2 | With `cacheComponents`, Next flagged `Date.now()` while prerendering pages that read the DB. | `container()` calls `connection()`, so DB access is always request-time. Cache reads explicitly with `"use cache"`. |
| A3 | Turbopack tried to bundle `new URL('../migrations', import.meta.url)`. | Library code takes paths as arguments. The app passes them with `/* turbopackIgnore: true */`. |
| A4 | Route Handlers and actions swallowed Next's control-flow errors in `catch`. | Call `unstable_rethrow(error)` first in every `catch` around Next APIs. |
| A5 | Prettier switched CSS to single quotes, the theme checker matched zero themes and **passed silently**. | Every checker fails when it finds nothing to check. |
| A6 | Next 16.5.0 was 1 day old, so the 3-day `minimumReleaseAge` blocked it. | Use `^16.4.6`. Renovate moves to 16.5 once it's mature. This is the supply-chain rule working as intended. |
| A7 | pnpm 12 blocks dependency build scripts by default. | Build scripts are opt-in via `allowBuilds` in `pnpm-workspace.yaml`. esbuild's is denied because it isn't needed. |
| A8 | Mock sign-in refused to run under `next start`. | Correct by design: it needs `DEMO_MODE=true`. E2E sets it, and client production never does. |
| A9 | An empty `<select>` showed "not in the right format". | `z.string().min(1).pipe(z.uuid())`: an empty picker reads "required", and a malformed id reads "format". |

**Measured on the reference app:** order list = 1 query, order detail = 1 query, place order = 3 statements,
cancel = 3 statements. Concurrent buyers can't oversell (5 parallel orders against 8 units: exactly 2 succeed).
