// Demo sign-in: pick a synthetic persona. A signed cookie stops casual tampering.
// Refuses to run in production unless DEMO_MODE=true (a deployed client demo, never real users).
import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { DEMO_PERSONAS, type DemoPersona } from '@nulogic/contracts';
import { env, isDemoAllowed } from '../env';

export const SESSION_COOKIE = 'nl_session';
const DEV_SECRET = 'dev-only-insecure-secret-change-me-0000';

function secret(): string {
  const configured = env().AUTH_SECRET;
  if (configured) return configured;
  if (env().NODE_ENV === 'production') throw new Error('AUTH_SECRET is required in production.');
  return DEV_SECRET;
}

const sign = (value: string) => createHmac('sha256', secret()).update(value).digest('base64url');

export function assertMockAllowed(): void {
  if (!isDemoAllowed())
    throw new Error('Mock sign-in is disabled in production. Set DEMO_MODE=true only for demo deployments.');
}

export function encodeSession(personaId: string): string {
  return `${personaId}.${sign(personaId)}`;
}

export function decodeSession(value: string | undefined): DemoPersona | null {
  if (!value || !isDemoAllowed()) return null;
  const [id = '', signature = ''] = value.split('.');
  const expected = Buffer.from(sign(id));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return DEMO_PERSONAS.find((p) => p.id === id) ?? null;
}
