'use client';

import { useShallow } from 'zustand/shallow';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatCurrency } from '@/lib/format-utils';
import { useStore } from '@/store';

const EMPTY: never[] = [];

const STATUS_PROGRESS: Record<string, number> = {
  'active-disbursing': 72,
  active: 58,
  planned: 18,
  closed: 100,
};

export function FundingPageClient() {
  const { portfolioConfig } = useStore(useShallow((state) => ({
    portfolioConfig: state.portfolioConfig,
  })));
  const sources = portfolioConfig?.fundingSources ?? EMPTY;
  const total = sources.reduce((sum, source) => sum + source.totalAmount, 0);
  const matched = sources.reduce((sum, source) => sum + (source.matchAmount ?? 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Funding Sources</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Portfolio funding streams, match commitments, and award status.
        </p>
      </div>

      <Card className="border-border/60 shadow-sm">
        <CardContent className="grid gap-4 p-5 md:grid-cols-2">
          <Summary label="Total Funding" value={formatCurrency(total)} />
          <Summary label="Required Match" value={formatCurrency(matched)} />
        </CardContent>
      </Card>

      {sources.length === 0 ? (
        <p className="text-sm text-muted-foreground">No funding sources configured. Add them via Settings.</p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-3">
          {sources.map((source) => (
            <Card key={source.id} className="border-border/60 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg">{source.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Detail label="Agency Type" value={source.source} />
                <Detail label="Award" value={formatCurrency(source.totalAmount)} />
                <Detail label="Match" value={formatCurrency(source.matchAmount ?? 0)} />
                <Detail label="Award Date" value={source.awardDate ?? 'TBD'} />
                <Detail label="Status" value={source.status} />
                <Progress value={STATUS_PROGRESS[source.status] ?? 35} className="h-2" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-bold">{value}</p>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}
