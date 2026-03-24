'use client';

import { LineChart } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { aggregateImpactByCategory, impactCategoryLabel } from '@/lib/impact-utils';
import { formatCurrencyShort } from '@/lib/format-utils';
import type { ImpactEntry } from '@/types/impact';

const CURRENCY_CATEGORIES = new Set(['research-funding-attracted', 'capital-invested', 'economic-impact']);

function formatValue(category: string, value: number) {
  if (CURRENCY_CATEGORIES.has(category)) {
    return formatCurrencyShort(value);
  }

  return value.toLocaleString();
}

export function ImpactSummary({
  entries,
  previousKpiProgress,
}: {
  entries: ImpactEntry[];
  previousKpiProgress?: Record<string, number>;
}) {
  const rollup = aggregateImpactByCategory(entries);
  const categories = Object.entries(rollup);

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {categories.length > 0 ? categories.map(([category, total]) => {
        const previous = previousKpiProgress?.[category] ?? 0;
        const delta = total - previous;

        return (
          <Card key={category} className="border-border/60 shadow-sm">
            <CardContent className="p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                {impactCategoryLabel(category as ImpactEntry['category'])}
              </p>
              <p className="mt-3 text-2xl font-bold">{formatValue(category, total)}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {entries.filter((entry) => entry.category === category).length} entries
                {delta !== 0 ? ` • ${delta > 0 ? '+' : ''}${formatValue(category, delta)}` : ''}
              </p>
            </CardContent>
          </Card>
        );
      }) : (
        <Card className="border-dashed border-border/60 md:col-span-2 xl:col-span-4">
          <CardContent className="flex flex-col items-center justify-center gap-3 p-8 text-center">
            <LineChart className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm font-medium">No impact entries recorded yet</p>
            <p className="text-xs text-muted-foreground">Add entries from the Impact page to track KPI progress.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
