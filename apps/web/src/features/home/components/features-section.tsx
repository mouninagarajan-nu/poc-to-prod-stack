import { FEATURES } from '../content';
import { IconCard, Section } from './section';

export function FeaturesSection() {
  return (
    <Section
      id="features"
      eyebrow="What's built in"
      title="Production basics, included from the first commit."
      intro="Everything below is already working in the sample Orders app, and checked by automated tests and CI."
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <IconCard key={f.title} {...f} />
        ))}
      </div>
    </Section>
  );
}
