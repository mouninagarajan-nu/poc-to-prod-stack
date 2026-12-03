import { LAYERS, PRINCIPLES, PROBLEMS, STEPS } from '../content';
import { IconCard, Section } from './section';

export function ProblemSection() {
  return (
    <Section
      id="problem"
      eyebrow="The problem"
      title="Demos are built to impress, not to last."
      intro="A demo replaces a slide deck and wins the deal. But it's usually built as a throwaway, so turning it into a real product means rebuilding it."
      tone="surface"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PROBLEMS.map((p) => (
          <IconCard key={p.title} {...p} />
        ))}
      </div>
    </Section>
  );
}

export function SolutionSection() {
  return (
    <Section
      id="solution"
      eyebrow="How it solves it"
      title="Build the demo on the production architecture from day one."
      intro="The demo isn't a prototype that gets rewritten. It's the first version of the real product, built with guardrails that keep it production-grade."
    >
      <div className="grid gap-4 md:grid-cols-3">
        {PRINCIPLES.map((p) => (
          <IconCard key={p.title} {...p} />
        ))}
      </div>
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex flex-col gap-2 rounded-lg border border-border p-5">
            <span className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
              {index + 1}
            </span>
            <h3 className="font-heading text-base font-semibold">{step.title}</h3>
            <p className="text-sm text-muted-foreground">{step.body}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

export function ArchitectureSection() {
  return (
    <Section
      id="architecture"
      eyebrow="What it is"
      title="A monorepo with clear layers."
      intro={
        <>
          Business rules sit in the middle and depend on nothing. The web app and the database plug in from
          the outside, so either can be replaced without touching the rules:{' '}
          <strong className="text-foreground">web → core ← adapters</strong>.
        </>
      }
      tone="surface"
    >
      <ul className="grid gap-3 md:grid-cols-5">
        {LAYERS.map((layer) => (
          <li
            key={layer.name}
            className={
              layer.name === 'core'
                ? 'flex flex-col gap-1 rounded-lg border-2 border-primary bg-card p-4'
                : 'flex flex-col gap-1 rounded-lg border border-border bg-card p-4'
            }
          >
            <span className="font-heading text-lg font-bold">{layer.name}</span>
            <code className="text-xs text-muted-foreground">{layer.path}</code>
            <p className="mt-1 text-sm text-foreground-subtle">{layer.body}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
