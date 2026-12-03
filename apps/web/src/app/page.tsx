// Marketing page: fully static (SSG). No cookies, no DB.
import { Button } from '@nulogic/ui/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@nulogic/ui/components/card';
import Link from 'next/link';
import { ThemeToggle } from '@/components/theme-toggle';

const FEATURES = [
  {
    title: 'Clean architecture',
    body: 'Business rules live in a framework-free core. Swap the database or auth provider without touching them.',
  },
  {
    title: 'One query per screen',
    body: 'Read models return exactly what each page renders. Query counts are asserted in tests.',
  },
  {
    title: 'Errors where they belong',
    body: 'Validation and business errors appear under the exact field, on the client and the server.',
  },
  {
    title: 'Themeable from day one',
    body: 'Every color is a token. A client theme is one CSS file, checked for contrast automatically.',
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-8 sm:py-16">
      <header className="flex items-center justify-between">
        <span className="font-heading text-lg font-bold text-heading">
          {process.env.NEXT_PUBLIC_APP_NAME ?? 'NULogic Demo'}
        </span>
        <ThemeToggle />
      </header>
      <main id="main" className="flex flex-col gap-10">
        <section className="flex flex-col gap-4">
          <h1 className="font-heading text-3xl font-bold sm:text-5xl">
            Demos that are ready for production.
          </h1>
          <p className="max-w-2xl text-lg text-foreground-subtle">
            This sample order-management app shows the NULogic POC-to-Prod stack: the same code a client sees
            in the demo is the code that goes live.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/sign-in">Try the demo</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/orders">Go to orders</Link>
            </Button>
          </div>
        </section>
        <section aria-label="Highlights" className="grid gap-4 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <Card key={f.title}>
              <CardHeader>
                <CardTitle>{f.title}</CardTitle>
                <CardDescription>{f.body}</CardDescription>
              </CardHeader>
              <CardContent />
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
}
