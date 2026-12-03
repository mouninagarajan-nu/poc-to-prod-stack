// The one way server code learns who is calling. Swap the adapter here for Better Auth / Entra ID.
import 'server-only';
import { createActor, type Actor } from '@nulogic/core';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { decodeSession, SESSION_COOKIE } from './mock-auth';

/** Current actor or null. Cached for the duration of one request. */
export const getActor = cache(async (): Promise<Actor | null> => {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  const persona = decodeSession(raw);
  if (!persona || !raw) return null;
  return createActor({
    userId: persona.id,
    sessionId: raw.slice(-12),
    name: persona.name,
    email: persona.email,
    roles: persona.roles,
  });
});

/** For pages: no session → sign-in page. */
export async function requireActor(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect('/sign-in');
  return actor;
}
