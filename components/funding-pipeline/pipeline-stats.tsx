'use client';

import { Card, CardContent } from '@/components/ui/card';
import { formatCurrencyShort, formatDate } from '@/lib/format-utils';
import type { FundingOpportunity } from '@/types/funding-opportunity';

function nearestDeadline(opportunities: FundingOpportunity[]) {
  return opportunities
    .filter((opportunity) => opportunity.deadline)
    .sort((left, right) => Date.parse(left.deadline ?? '') - Date.parse(right.deadline ?? ''))[0]?.deadline;
}

export function PipelineStats({
  opportunities,
  weightedValue,
}: {
  opportunities: FundingOpportunity[];
  weightedValue: number;
}) {
  const submittedCount = opportunities.filter((opportunity) => opportunity.stage === 'submitted').length;
  const awardedCount = opportunities.filter((opportunity) => opportunity.stage === 'awarded').length;
  const declinedCount = opportunities.filter((opportunity) => opportunity.stage === 'declined').length;
  const winRateBase = awardedCount + declinedCount;
  const winRate = winRateBase > 0 ? (awardedCount / winRateBase) * 100 : 0;
  const nextDeadline = nearestDeadline(opportunities);

  const stats = [
    {
      label: 'Total Opportunities',
      value: opportunities.length.toLocaleString(),
      hint: 'Tracked in the pipeline',
    },
    {
      label: 'Weighted Pipeline Value',
      value: formatCurrencyShort(weightedValue),
      hint: 'Active stages only',
    },
    {
      label: 'Submitted',
      value: submittedCount.toLocaleString(),
      hint: 'Awaiting review decisions',
    },
    {
      label: 'Win Rate',
      value: `${winRate.toFixed(0)}%`,
      hint: winRateBase > 0 ? `${awardedCount} awarded / ${winRateBase} decided` : 'No decisions yet',
    },
    {
      label: 'Nearest Deadline',
      value: nextDeadline ? formatDate(nextDeadline) : 'None scheduled',
      hint: nextDeadline ? 'Earliest upcoming submission' : 'Add opportunities to track timing',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
      {stats.map((stat) => (
        <Card key={stat.label} className="border-border/60 shadow-sm">
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{stat.label}</p>
            <p className="mt-3 text-2xl font-bold">{stat.value}</p>
            <p className="mt-2 text-xs text-muted-foreground">{stat.hint}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
