// Home page copy. Keep it here so the components stay presentational and the story is easy to edit.
import type { LucideIcon } from 'lucide-react';
import {
  Bot,
  Clock,
  Database,
  FlaskConical,
  Gauge,
  GitPullRequest,
  Layers,
  Palette,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  TriangleAlert,
  Zap,
} from 'lucide-react';

export type Item = { icon: LucideIcon; title: string; body: string };

export const PROBLEMS: Item[] = [
  {
    icon: Clock,
    title: 'Rewrite, not reuse',
    body: 'Demos are built fast to win the deal. When the client says yes, most of the code is thrown away and rebuilt. One recent conversion took 4 weeks.',
  },
  {
    icon: Layers,
    title: 'Architecture decided too late',
    body: 'UI, business rules and database calls end up in the same files. Separating frontend and backend, writing the LLD and adding structure happens after the demo, under pressure.',
  },
  {
    icon: Gauge,
    title: 'Slow queries hidden by tiny data',
    body: 'Ten rows of demo data hide 20-query pages. They only show up as slow screens once real data arrives.',
  },
  {
    icon: TriangleAlert,
    title: 'Production basics missing',
    body: 'No real sign-in or permissions, generic error popups, hard-coded colors, no tests. Each one becomes a separate project later.',
  },
];

export const PRINCIPLES: Item[] = [
  {
    icon: Layers,
    title: 'Decide once',
    body: 'Architecture, versions, rendering, error handling and theming are decided and written down before the first demo.',
  },
  {
    icon: ShieldCheck,
    title: 'Enforce automatically',
    body: 'Lint rules, tests and CI fail the build when a rule is broken. Nobody has to remember the rules.',
  },
  {
    icon: Bot,
    title: 'Make the right way the easy way',
    body: 'Ready-made helpers, a working reference feature, and AI instructions mean the quickest way to build is also the correct one.',
  },
];

export const STEPS = [
  {
    title: 'Start from the template',
    body: 'Two commands and the app runs locally, with a self-seeding database and demo sign-in. No accounts or setup needed.',
  },
  {
    title: 'Build the demo',
    body: "Copy the Orders example, or ask Claude. Claude reads the repo's rules and follows the same architecture.",
  },
  {
    title: 'Show it to the client',
    body: 'Deploy to Vercel with a Neon database. Personas let the client try every role safely.',
  },
  {
    title: 'Go to production',
    body: 'Swap demo sign-in and email for real providers, then point at the production database. The business code stays the same.',
  },
];

export const LAYERS = [
  { name: 'web', path: 'apps/web', body: 'Next.js pages, Server Actions, sign-in. The thin delivery layer.' },
  {
    name: 'core',
    path: 'packages/core',
    body: 'Business rules and use cases. Plain TypeScript: no framework, no SQL.',
  },
  {
    name: 'adapters',
    path: 'packages/adapters/*',
    body: 'Postgres today. Add MongoDB or an external API without touching core.',
  },
  {
    name: 'contracts',
    path: 'packages/contracts',
    body: 'Shared input schemas, error messages and permissions for client and server.',
  },
  { name: 'ui', path: 'packages/ui', body: 'Theme tokens and accessible, mobile-first components.' },
];

export const FEATURES: Item[] = [
  {
    icon: Layers,
    title: 'Clean, hexagonal architecture',
    body: 'Business logic is separate from the UI and the database. Lint rules fail the build if the layers get mixed.',
  },
  {
    icon: Gauge,
    title: 'Performance by rule',
    body: 'Each list or detail screen runs 1 query; writes run at most 3. Pagination stays fast on page 500. Tests count every query.',
  },
  {
    icon: TriangleAlert,
    title: 'Errors where they belong',
    body: "One message catalog for browser and server. A problem shows under the exact field it's about, such as row 2's quantity.",
  },
  {
    icon: ShieldCheck,
    title: 'Sign-in and permissions',
    body: 'Persona sign-in for demos, and permission checks in every use case. Records you are not allowed to see look like they do not exist.',
  },
  {
    icon: Palette,
    title: 'Themeable from day one',
    body: '13 base colors drive about 90 design tokens. A client theme is one file, with light and dark mode and an automatic contrast check.',
  },
  {
    icon: Zap,
    title: 'Modern rendering',
    body: 'Next.js 16 with React 19: static marketing pages, streamed app pages, partial prerendering and the React Compiler.',
  },
  {
    icon: Smartphone,
    title: 'Mobile first',
    body: 'Designed at phone width first. Browser tests run every flow on a phone and on a desktop.',
  },
  {
    icon: FlaskConical,
    title: 'Tested at every layer',
    body: 'Unit tests for rules, integration tests on real Postgres, component tests for forms, and end-to-end browser tests.',
  },
  {
    icon: Database,
    title: 'Safe data handling',
    body: 'Transactions, optimistic locking and atomic stock updates. Even with parallel buyers, an order can never oversell.',
  },
  {
    icon: RefreshCw,
    title: 'Always on current versions',
    body: 'Node 26 LTS, React 19, Next 16. Weekly automatic updates, a freshness check, and a 3-day wait on brand-new releases for supply-chain safety.',
  },
  {
    icon: Bot,
    title: 'AI-ready',
    body: "A CLAUDE.md file teaches Claude the repo's structure and rules, so AI-written code follows the same standards.",
  },
  {
    icon: GitPullRequest,
    title: 'Protected workflow',
    body: 'Changes to main and develop go through pull requests with approvals and passing CI.',
  },
];

export type Phase = { label: string; status: 'done' | 'next' | 'later'; items: string[] };

export const ROADMAP: Phase[] = [
  {
    label: 'Phase 1: Foundation',
    status: 'done',
    items: [
      'Monorepo with clean architecture and a working Orders reference app',
      'Postgres adapter with query-count and concurrency tests',
      'Theme system, field-level errors, persona sign-in',
      'CI, weekly freshness check, Renovate, branch protection',
    ],
  },
  {
    label: 'Phase 2: Build faster with AI',
    status: 'next',
    items: [
      'Claude skills: add a feature, entity, form or client theme, plus demo and production checklists',
      'Folder-level AI instructions for frontend, backend and database code',
      'Production sign-in adapter (Better Auth recommended; Clerk is the alternative)',
      'Real email provider, audit log and outbox for reliable side effects',
    ],
  },
  {
    label: 'Phase 3: Share across NULogic',
    status: 'later',
    items: [
      'NULogic App Builder plugin: start a new client app with one command',
      'Template repository, shared @nulogic packages and reusable CI workflows',
      'MongoDB adapter to prove plug-and-play databases',
      'Observability, an AWS deployment option, and multi-tenant support',
    ],
  },
];
