// Project home page: fully static (SSG). No cookies, no DB. Copy lives in src/features/home/content.ts.
import type { Metadata } from 'next';
import { FeaturesSection } from '@/features/home/components/features-section';
import { Hero } from '@/features/home/components/hero';
import { ClosingCta, RoadmapSection, SiteFooter } from '@/features/home/components/roadmap-section';
import { SiteHeader } from '@/features/home/components/site-header';
import {
  ArchitectureSection,
  ProblemSection,
  SolutionSection,
} from '@/features/home/components/story-sections';

export const metadata: Metadata = {
  title: { absolute: 'POC-to-Prod · NULogic' },
  description: "NULogic's starter kit for client demos that go to production without a rewrite.",
};

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <Hero />
        <ProblemSection />
        <SolutionSection />
        <ArchitectureSection />
        <FeaturesSection />
        <RoadmapSection />
        <ClosingCta />
      </main>
      <SiteFooter />
    </>
  );
}
