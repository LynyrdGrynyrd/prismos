import Link from 'next/link';
import { Check } from 'lucide-react';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { BrandMark } from '@/shared/components/BrandMark';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { TERMS } from '@/shared/lib/terms';
import { cn } from '@/shared/lib/utils';
import { buttonVariants } from '@/shared/ui/button';

const JOBS = [
  'Score a project as a team and see where you disagree.',
  'Compare what each project is likely to earn with what it still costs.',
  'Record go, hold or kill with the reason, and print the page for the room.',
];

const METHODS = ['PRISM', 'ECV', 'PI'] as const;

const NOTICE =
  'Pippin is not affiliated with, endorsed by, or connected to Dr. Robert G. Cooper, Stage-Gate International, or ITONICS. Stage-Gate® is a registered trademark of Stage-Gate International.';

/** For a person who runs new-product gate meetings and knows none of the methods. No client code: it loads as text. */
export function LandingPage() {
  // On a team server the visitor signs in, and the data is the team's.
  const inBrowser = !isAuthEnabled();
  return (
    <div className="min-h-screen bg-background wrap-anywhere [&_.container]:px-[min(2rem,32px)]">
      <header className="border-b">
        <div className="container flex h-14 items-center gap-2">
          <BrandMark className="h-7 w-7" />
          <span className="text-lg font-bold text-foreground">Pippin</span>
        </div>
      </header>

      <main id="main-content">
        <section
          aria-labelledby="hero"
          className="container grid grid-cols-1 items-center gap-8 py-8 md:py-12 lg:grid-cols-[2fr_3fr] lg:gap-12 lg:py-20"
        >
          <div className="flex flex-col items-start gap-6">
            <h1 id="hero" className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              Decide which new products to fund
            </h1>
            <ul className="flex flex-col gap-3 text-lg">
              {JOBS.map((job) => (
                <li key={job} className="flex gap-3">
                  <Check aria-hidden="true" className="mt-1.5 h-4 w-4 shrink-0 text-success" />
                  {job}
                </li>
              ))}
            </ul>
            <div className="flex max-w-full flex-col items-start gap-3">
              <Link
                href="/dashboard"
                className={cn(buttonVariants({ size: 'lg' }), 'h-auto min-h-11 max-w-full px-[min(2rem,32px)] py-2 text-center whitespace-normal')}
              >
                Open the dashboard
              </Link>
              {inBrowser && (
                <p className="text-sm text-muted-foreground">
                  Your first visit opens a sample portfolio.{' '}
                  <span className="block">Free. No account. Your data stays in this browser.</span>
                </p>
              )}
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- next/image is a client component, and its optimizer is off here */}
          <img
            src="/landing.webp"
            width={1200}
            height={840}
            alt="The dashboard of a sample portfolio: nine open projects, and the four that need a gate review with the reasons."
            className="h-auto w-full rounded-lg border shadow-lg"
          />
        </section>

        <section aria-labelledby="methods" className="border-t">
          <div className="container py-12">
            <SectionHeader id="methods" title="Methods" />
            <p>
              From Dr. Robert G. Cooper&apos;s published research. The{' '}
              <Link href="/case-study" className="font-medium text-primary underline underline-offset-4">
                Case Study
              </Link>{' '}
              works one project through them.
            </p>
            <dl className="mt-6 grid gap-6 md:grid-cols-3">
              {METHODS.map((term) => (
                <div key={term}>
                  <dt className="font-semibold">{term}</dt>
                  <dd className="text-muted-foreground">{TERMS[term]}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="container flex flex-col gap-2 py-6 text-sm text-muted-foreground">
          <p>{NOTICE}</p>
          <p>
            <a href="https://github.com/LynyrdGrynyrd/pippin" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-foreground">
              Source code (MIT License)
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
