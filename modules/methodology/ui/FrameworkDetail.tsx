'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen, Lightbulb } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Separator } from '@/shared/ui/separator';
import type { MethodologyFramework } from '@/modules/methodology/model/methodology-frameworks';
import { MathDisplay } from '@/shared/components/MathDisplay';
import { CalculatorSection } from './calculators/CalculatorSection';
import { NO_VALUE } from '@/shared/lib/format-utils';

const CATEGORY_BADGE_CLASS: Record<string, string> = {
  cooper: 'border-navy-800/30 text-navy-800 dark:border-slate-400 dark:text-slate-300',
  complementary: 'border-amber-500/30 text-amber-700 dark:text-amber-400',
};

const CATEGORY_LABEL: Record<string, string> = {
  cooper: 'Cooper Framework',
  complementary: 'Complementary',
};

function getKeyInsight(framework: MethodologyFramework): string {
  const [firstSentence = framework.theory] = framework.theory.split(/\.\s/);
  return firstSentence.endsWith('.') ? firstSentence : `${firstSentence}.`;
}

export function FrameworkDetail({ framework }: { framework: MethodologyFramework }) {
  const { formula } = framework;

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        href="/methodology"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Methodology Hub
      </Link>

      {/* Header */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight">{framework.name}</h1>
          <Badge
            variant="outline"
            className={CATEGORY_BADGE_CLASS[framework.category]}
          >
            {CATEGORY_LABEL[framework.category]}
          </Badge>
        </div>
        <p className="text-muted-foreground">{framework.description}</p>
      </div>

      <Separator />

      {/* Theory */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-navy-800 dark:text-slate-300" />
          <h2 className="text-lg font-semibold">Why It Matters</h2>
        </div>
        <div
          className="prose prose-slate max-w-none dark:prose-invert border-l-4 border-l-navy-800 pl-4"
        >
          {framework.theory.split('\n\n').map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
      </section>

      {/* Key Insight callout */}
      <div className="flex items-start gap-3 rounded-lg bg-amber-50 px-4 py-3 dark:bg-amber-950/30">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <p className="text-sm text-amber-900 dark:text-amber-200">
          <span className="font-semibold">Key insight: </span>
          {getKeyInsight(framework)}
        </p>
      </div>

      {/* Formula */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Formula / Key Relationships</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Main equation highlight */}
          <div className="rounded-md bg-slate-50 px-5 dark:bg-slate-900">
            <MathDisplay latex={formula.main} />
          </div>

          {/* Variable definitions table */}
          {formula.variables && formula.variables.length > 0 && (
            <div className="overflow-x-auto">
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

          {/* Notes */}
          {formula.notes && (
            <p className="text-xs text-muted-foreground leading-relaxed border-t pt-3">
              {formula.notes}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Interactive Calculator (if available for this framework) */}
      <CalculatorSection frameworkId={framework.id} />

      {/* References */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-navy-800 dark:text-slate-300" />
          <h2 className="text-lg font-semibold">References</h2>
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
              <div>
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

      {/* Try it CTA */}
      <div className="pt-2">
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
