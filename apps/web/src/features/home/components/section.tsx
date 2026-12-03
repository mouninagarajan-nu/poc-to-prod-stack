import type { ElementType, ReactNode } from 'react';
import { cn } from '@nulogic/ui/lib/cn';

type SectionProps = {
  id: string;
  eyebrow: string;
  title: string;
  intro?: ReactNode;
  tone?: 'default' | 'surface';
  children: ReactNode;
};

/** Page section with a consistent heading block. `tone` alternates backgrounds for rhythm. */
export function Section({ id, eyebrow, title, intro, tone = 'default', children }: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn('scroll-mt-16 px-4 py-14 sm:py-20', tone === 'surface' && 'bg-surface')}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <div className="flex max-w-3xl flex-col gap-3">
          <p className="text-xs font-semibold tracking-[0.2em] text-accent-ink uppercase">{eyebrow}</p>
          <h2 id={`${id}-title`} className="font-heading text-2xl font-bold sm:text-4xl">
            {title}
          </h2>
          {intro ? <p className="text-base text-foreground-subtle sm:text-lg">{intro}</p> : null}
        </div>
        {children}
      </div>
    </section>
  );
}

export function IconCard({ icon: Icon, title, body }: { icon: ElementType; title: string; body: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5 shadow-sm">
      <span className="flex size-10 items-center justify-center rounded-md bg-subtle-fill text-accent-ink">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <h3 className="font-heading text-base font-semibold">{title}</h3>
      <p className="text-sm text-muted-foreground">{body}</p>
    </div>
  );
}
