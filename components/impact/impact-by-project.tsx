'use client';

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { impactCategoryLabel } from '@/lib/impact-utils';
import { formatCurrencyShort, formatDate } from '@/lib/format-utils';
import { useStore } from '@/store';

const CURRENCY_CATEGORIES = new Set(['research-funding-attracted', 'capital-invested', 'economic-impact']);

export function ImpactByProject({ projectId }: { projectId: string }) {
  const allEntries = useStore((state) => state.impactEntries);
  const impactEntries = useMemo(() => allEntries.filter((entry) => entry.projectId === projectId), [allEntries, projectId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Impact Ledger</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {impactEntries.length > 0 ? impactEntries
          .slice()
          .sort((left, right) => Date.parse(right.date) - Date.parse(left.date))
          .map((entry) => (
            <div key={entry.id} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{impactCategoryLabel(entry.category)}</p>
                  <p className="text-sm text-muted-foreground">{formatDate(entry.date)}</p>
                </div>
                <p className="text-sm font-semibold">
                  {CURRENCY_CATEGORIES.has(entry.category)
                    ? formatCurrencyShort(entry.value)
                    : `${entry.value.toLocaleString()} ${entry.unit}`.trim()}
                </p>
              </div>
              {entry.evidenceNote ? <p className="mt-2 text-sm text-muted-foreground">{entry.evidenceNote}</p> : null}
            </div>
          )) : <p className="text-sm text-muted-foreground">No impact entries recorded for this project yet.</p>}
      </CardContent>
    </Card>
  );
}
