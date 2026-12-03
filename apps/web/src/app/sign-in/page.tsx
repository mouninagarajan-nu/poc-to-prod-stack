import { DEMO_PERSONAS } from '@nulogic/contracts';
import { Button } from '@nulogic/ui/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@nulogic/ui/components/card';
import { Alert, Skeleton } from '@nulogic/ui/components/feedback';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { signInAsPersona } from '@/server/auth/actions';
import { isDemoAllowed } from '@/server/env';

export const metadata: Metadata = { title: 'Sign in' };

export default function SignInPage({ searchParams }: PageProps<'/sign-in'>) {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>Sign in to the demo</CardTitle>
          <CardDescription>
            Pick a persona to see what each role can do. These are synthetic demo users.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-64" />}>
            <PersonaList searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

async function PersonaList({ searchParams }: Pick<PageProps<'/sign-in'>, 'searchParams'>) {
  const { next } = await searchParams;
  if (!isDemoAllowed()) {
    return (
      <Alert tone="warning" title="Demo sign-in is turned off">
        Connect a real identity provider, or set DEMO_MODE=true on a demo deployment.
      </Alert>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {DEMO_PERSONAS.map((p) => (
        <li key={p.id}>
          <form action={signInAsPersona}>
            <input type="hidden" name="personaId" value={p.id} />
            <input type="hidden" name="next" value={typeof next === 'string' ? next : ''} />
            <Button
              type="submit"
              variant="secondary"
              className="h-auto w-full flex-col items-start gap-0.5 py-3 text-left whitespace-normal"
            >
              <span className="font-semibold">{p.name}</span>
              <span className="text-xs text-muted-foreground">
                {p.roles.join(', ')} · {p.blurb}
              </span>
            </Button>
          </form>
        </li>
      ))}
    </ul>
  );
}
