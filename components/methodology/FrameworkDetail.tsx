'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen, Quote } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import type { MethodologyFramework } from '@/data/methodology-frameworks';

const CATEGORY_BADGE_CLASS: Record<string, string> = {
  cooper: 'border-navy-800/30 text-navy-800 dark:border-slate-400 dark:text-slate-300',
  complementary: 'border-amber-500/30 text-amber-700 dark:text-amber-400',
};

const CATEGORY_LABEL: Record<string, string> = {
  cooper: 'Cooper Framework',
  complementary: 'Complementary',
};

export function FrameworkDetail({ framework }: { framework: MethodologyFramework }) {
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
        <div className="prose prose-slate max-w-none dark:prose-invert">
          {framework.theory.split('\n\n').map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
      </section>

      {/* Formula */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Formula / Key Relationships</CardTitle>
        </CardHeader>
        <CardContent>
          <pre className="whitespace-pre-wrap rounded-md bg-slate-50 p-4 font-mono text-sm dark:bg-slate-900">
            {framework.formula}
          </pre>
        </CardContent>
      </Card>

      {/* Citation */}
      <Card className="border-l-4 border-l-navy-800 dark:border-l-amber-500">
        <CardContent className="flex items-start gap-3 pt-6">
          <Quote className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">{framework.citation}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Published {framework.year}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Try it CTA */}
      <div className="pt-2">
        <Button asChild>
          <Link href={framework.tryItHref}>
            {framework.tryItLabel}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
