'use client';

import { useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useStore } from '@/store';

const EMPTY: never[] = [];

const CATEGORY_STYLES: Record<string, { bg: string; text: string; border: string; label: string }> = {
  governance: { bg: 'bg-purple-500/10', text: 'text-purple-600 dark:text-purple-400', border: 'border-purple-500/20', label: 'Governance' },
  funding: { bg: 'bg-green-500/10', text: 'text-green-600 dark:text-green-500', border: 'border-green-500/20', label: 'Funding' },
  portfolio: { bg: 'bg-blue-500/10', text: 'text-blue-600 dark:text-blue-400', border: 'border-blue-500/20', label: 'Portfolio' },
  infrastructure: { bg: 'bg-amber-500/10', text: 'text-amber-600 dark:text-amber-500', border: 'border-amber-500/20', label: 'Infrastructure' },
  performance: { bg: 'bg-red-500/10', text: 'text-red-600 dark:text-red-400', border: 'border-red-500/20', label: 'Performance' },
};

const STATUS_STYLES: Record<string, { dot: string; label: string }> = {
  complete: { dot: 'bg-green-500', label: 'Complete' },
  'in-progress': { dot: 'bg-amber-500', label: 'In Progress' },
  planned: { dot: 'bg-muted-foreground/40', label: 'Planned' },
};

export function TimelinePageClient() {
  const portfolioConfig = useStore((state) => state.portfolioConfig);
  const milestones = portfolioConfig?.timelineMilestones ?? EMPTY;

  const byYear = useMemo(() => {
    const grouped = milestones.reduce<Record<string, typeof milestones>>((acc, m) => {
      const year = m.date.slice(0, 4);
      if (!acc[year]) acc[year] = [];
      acc[year].push(m);
      return acc;
    }, {});
    return { years: Object.keys(grouped).sort(), grouped };
  }, [milestones]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Timeline</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Portfolio milestones across funding, governance, infrastructure, and performance.
        </p>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-6">
            <div className="flex items-center gap-4 text-sm">
              <span className="font-medium text-muted-foreground">Status:</span>
              {Object.entries(STATUS_STYLES).map(([key, s]) => (
                <span key={key} className="flex items-center gap-1.5">
                  <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />
                  <span className="text-muted-foreground">{s.label}</span>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-3 text-sm">
              <span className="font-medium text-muted-foreground">Category:</span>
              {Object.entries(CATEGORY_STYLES).map(([key, s]) => (
                <Badge key={key} variant="outline" className={`${s.bg} ${s.text} ${s.border} text-[0.6rem]`}>
                  {s.label}
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Major Milestones</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative">
            <div className="absolute left-[7px] top-0 bottom-0 w-0.5 bg-border md:left-1/2 md:-translate-x-px" />

            {byYear.years.map((year) => (
              <div key={year}>
                {/* Year marker pill */}
                <div className="relative mb-6 mt-2 flex items-center">
                  <div className="-ml-1 z-10 rounded-full bg-primary px-3 py-1 text-sm font-bold text-primary-foreground md:absolute md:left-1/2 md:ml-0 md:-translate-x-1/2">
                    {year}
                  </div>
                </div>

                {byYear.grouped[year].map((m, mi) => {
                  const cat = CATEGORY_STYLES[m.category] ?? CATEGORY_STYLES.portfolio;
                  const status = STATUS_STYLES[m.status] ?? STATUS_STYLES.planned;
                  const isLeft = mi % 2 === 0;
                  const monthLabel = new Date(m.date + '-01').toLocaleDateString('en-US', { month: 'short' });

                  return (
                    <div key={m.date + m.label} className="relative mb-6 flex items-start last:mb-0">
                      <div className={`absolute left-0 z-10 h-[15px] w-[15px] rounded-full border-2 border-background md:left-1/2 md:-translate-x-1/2 ${status.dot}`} />
                      <div className={`ml-8 md:ml-0 md:w-[45%] ${isLeft ? 'md:mr-auto md:pr-8 md:text-right' : 'md:ml-auto md:pl-8'}`}>
                        <div className="rounded-lg border bg-card p-3 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                          <div className={`mb-1 flex items-center gap-2 ${isLeft ? 'md:justify-end' : ''}`}>
                            <span className="font-mono text-xs text-muted-foreground">{monthLabel} {year}</span>
                            <Badge variant="outline" className={`${cat.bg} ${cat.text} ${cat.border} px-1.5 py-0 text-[0.6rem]`}>
                              {cat.label}
                            </Badge>
                          </div>
                          <p className="text-sm font-medium">{m.label}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
