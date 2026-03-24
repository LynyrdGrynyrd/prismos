'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatCurrency } from '@/lib/format-utils';
import { useStore } from '@/store';

const DISBURSEMENT_PROGRESS: Record<string, number> = {
  'active-disbursing': 72,
  active: 58,
  planned: 18,
  closed: 100,
};

function statusLabel(status: string) {
  return status
    .split('-')
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(' ');
}

export function FundingOverview() {
  const portfolioConfig = useStore((state) => state.portfolioConfig);
  const fundingSources = portfolioConfig?.fundingSources ?? [];

  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader>
        <CardTitle>Funding Overview</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {fundingSources.map((source) => {
          const progress = DISBURSEMENT_PROGRESS[source.status] ?? 35;

          return (
            <div key={source.id} className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium leading-none">{source.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{statusLabel(source.status)}</p>
                </div>
                <div className="text-right text-sm">
                  <p className="font-semibold">{formatCurrency(source.totalAmount)}</p>
                  {source.matchAmount ? (
                    <p className="text-muted-foreground">Match {formatCurrency(source.matchAmount)}</p>
                  ) : null}
                </div>
              </div>
              <Progress value={progress} className="h-2" />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
