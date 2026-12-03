import { Button } from '@nulogic/ui/components/button';
import { Badge } from '@nulogic/ui/components/feedback';
import { CheckCircle2, Circle } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { ROADMAP, type Phase } from '../content';
import { Section } from './section';

const STATUS: Record<Phase['status'], { label: string; tone: 'success' | 'info' | 'neutral' }> = {
  done: { label: 'Done', tone: 'success' },
  next: { label: 'Next', tone: 'info' },
  later: { label: 'Planned', tone: 'neutral' },
};

export function RoadmapSection() {
  return (
    <Section
      id="roadmap"
      eyebrow="Future plan"
      title="From one template to how NULogic builds every web demo."
      tone="surface"
    >
      <ol className="grid gap-4 lg:grid-cols-3">
        {ROADMAP.map((phase) => {
          const status = STATUS[phase.status];
          const Icon = phase.status === 'done' ? CheckCircle2 : Circle;
          return (
            <li key={phase.label} className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-base font-semibold">{phase.label}</h3>
                <Badge tone={status.tone}>{status.label}</Badge>
              </div>
              <ul className="flex flex-col gap-2">
                {phase.items.map((item) => (
                  <li key={item} className="flex gap-2 text-sm text-foreground-subtle">
                    <Icon
                      aria-hidden="true"
                      className={
                        phase.status === 'done'
                          ? 'mt-0.5 size-4 shrink-0 text-success-ink'
                          : 'mt-0.5 size-4 shrink-0 text-muted-foreground'
                      }
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

export function ClosingCta() {
  return (
    <section aria-labelledby="cta-title" className="px-4 py-16 sm:py-20">
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 text-center">
        <h2 id="cta-title" className="font-heading text-2xl font-bold sm:text-4xl">
          See it working.
        </h2>
        <p className="text-foreground-subtle">
          Sign in as a manager, member or viewer. Place an order, try ordering more than is in stock, and
          cancel an order to see each role&apos;s permissions.
        </p>
        <Button asChild size="lg">
          <Link href="/sign-in">Try the demo app</Link>
        </Button>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border px-4 py-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-sm text-muted-foreground sm:flex-row">
        {/* Navy wordmark is for light backgrounds only (brand rule); dark mode shows the name as text. */}
        <Image
          src="/brand/nulogic-wordmark.png"
          alt="NULogic"
          width={120}
          height={45}
          className="dark:hidden"
        />
        <span className="hidden font-heading font-bold text-foreground dark:inline">NULogic</span>
        <p>Synthetic demo data only. No real customers or orders.</p>
      </div>
    </footer>
  );
}
