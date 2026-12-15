'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { Separator } from '@/shared/ui/separator';
import type { MethodologyFramework } from '@/modules/methodology/model/methodology-frameworks';
import { MathDisplay } from '@/shared/components/MathDisplay';
import { CalculatorSection } from './calculators/CalculatorSection';
import { CATEGORY_BADGE_CLASS } from './category-badge';
import { NO_VALUE } from '@/shared/lib/format-utils';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { PageHeader } from '@/shared/components/PageHeader';

const CATEGORY_LABEL: Record<string, string> = {
  cooper: 'Cooper Framework',
  complementary: 'Complementary',
};

export function FrameworkDetail({ framework }: { framework: MethodologyFramework }) {
  const { formula } = framework;

  return (
    <div className="space-y-6">
      {/* Screen-only controls stay off the printed page (C-31). */}
      <Link
        href="/methodology"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground print:hidden"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Methodology Hub
      </Link>

      <div className="space-y-2">
        <PageHeader
          title={framework.name}
          label={
            <Badge variant="outline" className={CATEGORY_BADGE_CLASS[framework.category]}>
              {CATEGORY_LABEL[framework.category]}
            </Badge>
          }
        />
        <p className="text-muted-foreground">{framework.description}</p>
      </div>

      <Separator />

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-navy-800 dark:text-slate-300" />
          <SectionHeader title="Why It Matters" className="mb-0 flex-1" />
        </div>
        {/* No typography plugin is loaded, so prose classes set no spacing: the gap does (C-25). */}
        <div className="flex flex-col gap-3 border-l-4 border-l-navy-800 pl-4">
          {/* A paragraph may open with a lead-in written **like this**: bold, without the asterisks. */}
          {framework.theory.split('\n\n').map((paragraph, i) => (
            <p key={i}>
              {paragraph.split(/\*\*(.+?)\*\*/).map((part, j) => (j % 2 === 1 ? <strong key={j}>{part}</strong> : part))}
            </p>
          ))}
        </div>
      </section>

      <section>
        {/* A heading, as the page's other sections have (C-16). */}
        <SectionHeader title="Formula / Key Relationships" />
        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="rounded-md bg-slate-50 px-5 dark:bg-slate-900">
              <MathDisplay latex={formula.main} />
            </div>

            {formula.variables && formula.variables.length > 0 && (
              // A wide table scrolls in its own region; focusable so the keyboard can scroll it, as MathDisplay (C-22).
              <div
                role="region"
                aria-label="Variables"
                tabIndex={0}
                className="overflow-x-auto rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <th className="pb-2 pr-4 w-24">Variable</th>
                      <th className="pb-2 pr-4">Description</th>
                      <th className="pb-2 w-28 text-right">Type / Unit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {formula.variables.map((v, i) => (
                      <tr
                        key={v.symbol}
                        className={`border-b last:border-0 ${i % 2 === 0 ? '' : 'bg-slate-50/60 dark:bg-slate-900/40'}`}
                      >
                        <td className="py-2 pr-4 font-mono font-semibold text-navy-800 dark:text-slate-300">
                          {v.symbol}
                        </td>
                        <td className="py-2 pr-4 text-muted-foreground">{v.description}</td>
                        <td className="py-2 text-right text-xs text-muted-foreground">
                          {v.unit ?? NO_VALUE}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {formula.notes && (
              <p className="text-xs text-muted-foreground leading-relaxed border-t pt-3">
                {formula.notes}
              </p>
            )}
          </CardContent>
        </Card>
      </section>

      <CalculatorSection frameworkId={framework.id} />

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-navy-800 dark:text-slate-300" />
          <SectionHeader title="References" className="mb-0 flex-1" />
          <Badge variant="outline" className="text-xs">
            {framework.citations.length} {framework.citations.length === 1 ? 'source' : 'sources'}
          </Badge>
        </div>
        <div className="space-y-2">
          {framework.citations.map((c, i) => (
            <div key={i} className="flex items-start gap-2 text-sm">
              <span className="text-muted-foreground font-mono text-xs mt-0.5 shrink-0">
                [{i + 1}]
              </span>
              {/* A long URL wraps instead of widening the page on a phone (C-21). */}
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <p>{c.text}</p>
                {c.doi && (
                  <a
                    href={`https://doi.org/${c.doi}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-navy-800 dark:text-amber-400 hover:underline"
                  >
                    DOI: {c.doi}
                  </a>
                )}
                {c.url && !c.doi && (
                  <a
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-navy-800 dark:text-amber-400 hover:underline"
                  >
                    {c.url}
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="pt-2 print:hidden">
        <Button
          asChild
          className="w-full bg-navy-800 text-white hover:bg-[#16304f] dark:bg-navy-800 dark:hover:bg-[#16304f]"
        >
          <Link href={framework.tryItHref}>
            {framework.tryItLabel}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
