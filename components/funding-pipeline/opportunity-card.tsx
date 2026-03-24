'use client';

import { memo } from 'react';
import { ArrowUpRight, CalendarDays, Landmark, Link2, UserRound } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { formatCurrencyShort, formatDate } from '@/lib/format-utils';
import { cn } from '@/lib/utils';
import type { FundingOpportunity } from '@/types/funding-opportunity';

function probabilityTone(probability: number) {
  if (probability >= 70) {
    return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200';
  }

  if (probability >= 40) {
    return 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200';
  }

  return 'bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-200';
}

export const OpportunityCard = memo(function OpportunityCard({
  opportunity,
  onClick,
}: {
  opportunity: FundingOpportunity;
  onClick: (id: string) => void;
}) {
  return (
    <Card
      role="button"
      tabIndex={0}
      className="cursor-pointer border-border/60 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
      onClick={() => onClick(opportunity.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick(opportunity.id);
        }
      }}
    >
      <CardHeader className="space-y-3 p-4 pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="line-clamp-2 text-sm font-semibold leading-snug">{opportunity.title}</p>
            <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
              <Landmark className="h-3.5 w-3.5" />
              <span className="truncate">{opportunity.agency}</span>
            </p>
          </div>
          <ArrowUpRight className="mt-0.5 h-4 w-4 text-muted-foreground" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge className={cn('border-transparent', probabilityTone(opportunity.awardProbability))}>
            {opportunity.awardProbability}% probability
          </Badge>
          <Badge variant="outline">{opportunity.stage.replace(/-/g, ' ')}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 p-4 pt-0">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Amount</p>
          <p className="mt-1 text-sm font-semibold">{formatCurrencyShort(opportunity.amount)}</p>
        </div>

        <div className="space-y-2 text-xs text-muted-foreground">
          <p className="flex items-center gap-2">
            <CalendarDays className="h-3.5 w-3.5" />
            <span>{opportunity.deadline ? formatDate(opportunity.deadline) : 'No deadline set'}</span>
          </p>
          <p className="flex items-center gap-2">
            <UserRound className="h-3.5 w-3.5" />
            <span>{opportunity.programOfficer?.name ?? 'No program officer assigned'}</span>
          </p>
          <p className="flex items-center gap-2">
            <Link2 className="h-3.5 w-3.5" />
            <span>{opportunity.projectIds.length} linked project{opportunity.projectIds.length === 1 ? '' : 's'}</span>
          </p>
        </div>
      </CardContent>
    </Card>
  );
});
