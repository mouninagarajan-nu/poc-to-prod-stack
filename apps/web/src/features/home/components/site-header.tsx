import { Button } from '@nulogic/ui/components/button';
import Image from 'next/image';
import Link from 'next/link';
import { ThemeToggle } from '@/components/theme-toggle';

const NAV = [
  { href: '#problem', label: 'Problem' },
  { href: '#solution', label: 'How it works' },
  { href: '#features', label: 'Features' },
  { href: '#roadmap', label: 'Roadmap' },
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-header/95 text-header-foreground backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Link
          href="/"
          className="flex items-center gap-2 font-heading font-bold text-header-foreground no-underline"
        >
          <Image src="/brand/nulogic-g.png" alt="" width={24} height={26} priority />
          <span>POC-to-Prod</span>
        </Link>
        <nav aria-label="Sections" className="ml-4 hidden gap-5 md:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm text-header-foreground no-underline hover:underline"
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <Button asChild size="sm">
            <Link href="/sign-in">Try the demo</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
