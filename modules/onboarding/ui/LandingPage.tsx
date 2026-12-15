'use client';

import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  ExternalLink,
  FolderGit2,
  Target,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import { BrandMark } from '@/shared/components/BrandMark';

const GITHUB_URL = 'https://github.com/LynyrdGrynyrd/prismos';

/** `frameworkCount` comes from the server page, so the framework texts stay out of this client bundle. */
export function LandingPage({ frameworkCount }: { frameworkCount: number }) {
  const features = [
    {
      icon: Target,
      title: 'PRISM Scoring',
      description:
        "Score projects on Cooper's 7 criteria and 20 sub-factors for a probability of success (Ps)",
    },
    {
      icon: Calculator,
      title: 'ECV Calculator',
      description:
        // Gates 2-5 each have a formula; Gate 1 has none (C-28).
        'Gate-specific Expected Commercial Value, a formula for each of Gates 2-5',
    },
    {
      icon: BarChart3,
      title: 'Portfolio Dashboard',
      description: 'Bubble charts, strategic buckets and the productivity index (PI): ECV per dollar still to spend',
    },
    {
      icon: BookOpen,
      title: 'Methodology Hub',
      description: `Interactive reference for ${frameworkCount} innovation frameworks`,
    },
  ] as const;

  return (
    <div className="min-h-screen bg-background">
      {/* Nav bar: below the skip link's z-50, so the focused skip link shows over it (C-20). */}
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-sm supports-backdrop-filter:bg-background/60">
        <div className="container flex h-14 items-center justify-between">
          <div className="flex items-center gap-2">
            <BrandMark className="h-7 w-7" />
            <span className="text-lg font-bold text-foreground">PrismOS</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              {/* Icon only on a phone, so Launch App keeps its room. */}
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
              >
                <FolderGit2 aria-hidden="true" className="h-4 w-4 sm:mr-1.5" />
                <span className="hidden sm:inline">GitHub</span>
              </a>
            </Button>
            <Button size="sm" asChild>
              <Link href="/dashboard">
                Launch App
                <ArrowRight aria-hidden="true" className="ml-1.5 hidden h-4 w-4 sm:inline" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main id="main-content">
      {/* Hero */}
      <section
        className="container flex flex-col items-center gap-8 pb-16 pt-20 text-center md:pt-28 lg:pt-36"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(30, 58, 95, 0.08), transparent), linear-gradient(rgba(30, 58, 95, 0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(30, 58, 95, 0.03) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 40px 40px, 40px 40px',
        }}
      >
        <Badge variant="secondary" className="px-3 py-1 text-sm">
          Open Source &middot; MIT License
        </Badge>

        <div className="flex max-w-3xl flex-col items-center gap-4">
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            PrismOS
          </h1>
          <p className="text-xl text-muted-foreground sm:text-2xl">
            Open-source innovation portfolio management
          </p>
          <p className="max-w-2xl text-base text-muted-foreground">
            Built on Dr. Robert G. Cooper&apos;s PRISM, ECV and stage-gate
            process
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button size="lg" asChild>
            <Link href="/dashboard">
              Launch App
              <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <Button variant="outline" size="lg" asChild>
            <Link href="/case-study">Case Study</Link>
          </Button>
          <Button variant="outline" size="lg" asChild>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <FolderGit2 aria-hidden="true" className="mr-2 h-4 w-4" />
              View on GitHub
              <ExternalLink aria-hidden="true" className="ml-2 h-3 w-3" />
            </a>
          </Button>
        </div>
      </section>

      {/* Feature cards */}
      <section className="container pb-20">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => (
            // Not links, so no hover lift that reads as one (C-28).
            <Card key={feature.title}>
              <CardHeader className="pb-3">
                <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
                  <feature.icon aria-hidden="true" className="h-5 w-5 text-accent" />
                </div>
                {/* A heading under the page's h1, so the features can be jumped between (C-16). */}
                <CardTitle className="text-lg">
                  <h2>{feature.title}</h2>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-sm leading-relaxed">
                  {feature.description}
                </CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Cooper citation section */}
      <section className="border-t border-navy-800/10 bg-navy-800/3">
        <div className="container flex flex-col items-center gap-6 py-16 text-center">
          <BookOpen aria-hidden="true" className="h-8 w-8 text-muted-foreground" />
          <div className="max-w-2xl space-y-3">
            <p className="text-base text-foreground">
              Based on the published research of Dr. Robert G. Cooper, creator
              of the Stage-Gate&reg; process
            </p>
            <p className="text-xs text-muted-foreground">
              Stage-Gate&reg; is a registered trademark of Stage-Gate
              International
            </p>
          </div>
          <Badge variant="outline" className="text-xs">
            MIT License
          </Badge>
        </div>
      </section>
      </main>

      <footer className="border-t">
        <div className="container flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground sm:flex-row sm:justify-between">
          <p>&copy; {new Date().getFullYear()} PrismOS Contributors</p>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-foreground"
          >
            <FolderGit2 aria-hidden="true" className="h-3.5 w-3.5" />
            LynyrdGrynyrd/prismos
          </a>
        </div>
      </footer>
    </div>
  );
}
