import { Button } from '@nulogic/ui/components/button';
import { EmptyState } from '@nulogic/ui/components/feedback';
import Link from 'next/link';

export default function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-md px-4 py-16">
      <EmptyState
        title="Page not found"
        description="It may have been moved, or you may not have access to it."
        action={
          <Button asChild>
            <Link href="/orders">Go to orders</Link>
          </Button>
        }
      />
    </main>
  );
}
