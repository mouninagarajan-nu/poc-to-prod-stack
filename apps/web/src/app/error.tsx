'use client';
// Last-resort boundary for unexpected render errors. Shows the digest so support can find the server log.
import { Button } from '@nulogic/ui/components/button';
import { Alert } from '@nulogic/ui/components/feedback';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main" className="mx-auto flex max-w-md flex-col gap-4 px-4 py-16">
      <Alert tone="danger" title="Something went wrong.">
        <p>Please try again. If it keeps happening, contact support.</p>
        {error.digest ? <p className="text-xs opacity-80">Reference: {error.digest}</p> : null}
      </Alert>
      <Button onClick={reset} className="self-start">
        Try again
      </Button>
    </main>
  );
}
