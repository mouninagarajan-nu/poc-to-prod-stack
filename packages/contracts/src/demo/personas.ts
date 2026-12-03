// Synthetic demo users. The mock auth adapter signs in as one of these; the seed script creates them.
// Never real people, never real emails (example.test is reserved and can't receive mail).
import type { Role } from '../auth/permissions';

export type DemoPersona = { id: string; name: string; email: string; roles: Role[]; blurb: string };

export const DEMO_PERSONAS: readonly DemoPersona[] = [
  {
    id: '0193a000-0000-7000-8000-000000000001',
    name: 'Avery Admin',
    email: 'admin@example.test',
    roles: ['admin'],
    blurb: 'Can do everything',
  },
  {
    id: '0193a000-0000-7000-8000-000000000002',
    name: 'Morgan Manager',
    email: 'manager@example.test',
    roles: ['manager'],
    blurb: 'Sees and cancels all orders',
  },
  {
    id: '0193a000-0000-7000-8000-000000000003',
    name: 'Riley Member',
    email: 'member@example.test',
    roles: ['member'],
    blurb: 'Places and cancels own orders',
  },
  {
    id: '0193a000-0000-7000-8000-000000000004',
    name: 'Casey Viewer',
    email: 'viewer@example.test',
    roles: ['viewer'],
    blurb: 'Read-only',
  },
];
