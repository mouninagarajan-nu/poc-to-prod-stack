import { Button } from '@nulogic/ui/components/button';
import { Skeleton } from '@nulogic/ui/components/feedback';
import Link from 'next/link';
import { Suspense } from 'react';
import { getActor } from '@/server/auth/session';
import { signOut } from '@/server/auth/actions';
import { ThemeToggle } from './theme-toggle';

export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-header text-header-foreground">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
        <Link href="/orders" className="font-heading font-bold text-header-foreground no-underline">
          {process.env.NEXT_PUBLIC_APP_NAME ?? 'NULogic Demo'}
        </Link>
        <nav aria-label="Main" className="ml-2 hidden sm:block">
          <Link href="/orders" className="text-sm text-header-foreground">
            Orders
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <Suspense fallback={<Skeleton className="h-9 w-24" />}>
            <UserMenu />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

async function UserMenu() {
  const actor = await getActor();
  if (!actor) {
    return (
      <Button asChild size="sm">
        <Link href="/sign-in">Sign in</Link>
      </Button>
    );
  }
  return (
    <form action={signOut} className="flex items-center gap-2">
      <span className="hidden text-sm sm:inline" title={actor.roles.join(', ')}>
        {actor.name}
      </span>
      <Button type="submit" variant="ghost" size="sm">
        Sign out
      </Button>
    </form>
  );
}
