import { Button } from '@nulogic/ui/components/button';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

const STATS = [
  { value: '4 weeks', label: 'spent converting one past demo into a production app' },
  { value: '1 query', label: 'per screen, enforced by automated tests' },
  { value: 'Same code', label: 'from the client demo to production' },
];

export function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="relative overflow-hidden px-4 pt-14 pb-16 sm:pt-24 sm:pb-24"
    >
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-(image:--brand-gradient)" />
      <div className="mx-auto flex max-w-6xl flex-col gap-10">
        <div className="flex max-w-3xl flex-col gap-5">
          <p className="text-xs font-semibold tracking-[0.2em] text-accent-ink uppercase">
            NULogic engineering · Infinite Innovation
          </p>
          <h1 id="hero-title" className="font-heading text-4xl leading-tight font-extrabold sm:text-6xl">
            Client demos that are ready for production.
          </h1>
          <p className="text-lg text-foreground-subtle sm:text-xl">
            POC-to-Prod is NULogic&apos;s starter kit for Next.js web apps. Anyone (sales, delivery leads or
            engineers) can build a convincing client demo on the same architecture we ship to production. When
            the client says yes, we go live instead of starting over.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/sign-in">
                Try the demo app <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <a href="#solution">See how it works</a>
            </Button>
          </div>
        </div>
        <dl className="grid gap-4 sm:grid-cols-3">
          {STATS.map((s) => (
            <div key={s.value} className="rounded-lg border border-border bg-surface p-5">
              <dt className="sr-only">{s.label}</dt>
              <dd className="flex flex-col gap-1">
                <span className="font-heading text-3xl font-bold text-heading">{s.value}</span>
                <span className="text-sm text-muted-foreground">{s.label}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
