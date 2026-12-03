'use server';
import { DEMO_PERSONAS } from '@nulogic/contracts';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { assertMockAllowed, encodeSession, SESSION_COOKIE } from './mock-auth';

/** Only same-site relative paths: blocks open redirects like //evil.example. */
const safeNext = (value: FormDataEntryValue | null) => {
  const next = typeof value === 'string' ? value : '';
  return next.startsWith('/') && !next.startsWith('//') ? next : '/orders';
};

export async function signInAsPersona(formData: FormData): Promise<void> {
  assertMockAllowed();
  const persona = DEMO_PERSONAS.find((p) => p.id === formData.get('personaId'));
  if (!persona) redirect('/sign-in');
  const jar = await cookies();
  jar.set(SESSION_COOKIE, encodeSession(persona.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 8,
  });
  redirect(safeNext(formData.get('next')) as '/orders');
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  redirect('/');
}
