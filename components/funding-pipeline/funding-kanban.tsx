'use client';

import { useMemo } from 'react';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { formatCurrencyShort } from '@/lib/format-utils';
import type { FundingOpportunity, FundingOpportunityStage } from '@/types/funding-opportunity';
import { OpportunityCard } from './opportunity-card';

const STAGE_ORDER: FundingOpportunityStage[] = [
  'researching',
  'shortlisted',
  'writing',
  'submitted',
  'under-review',
  'awarded',
  'declined',
];

function stageLabel(stage: FundingOpportunityStage) {
  return stage.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function FundingKanban({
  opportunities,
  onOpportunityClick,
}: {
  opportunities: FundingOpportunity[];
  onOpportunityClick: (id: string) => void;
}) {
  const columns = useMemo(
    () =>
      STAGE_ORDER.map((stage) => {
        const stageOpportunities = opportunities.filter((opportunity) => opportunity.stage === stage);
        const totalAmount = stageOpportunities.reduce((sum, opportunity) => sum + opportunity.amount, 0);

        return {
          stage,
          opportunities: stageOpportunities,
          totalAmount,
        };
      }),
    [opportunities],
  );

  return (
    <ScrollArea className="w-full whitespace-nowrap rounded-xl border border-border/60 bg-muted/30">
      <div className="flex min-w-max gap-4 p-4">
        {columns.map((column) => (
          <div key={column.stage} className="w-80 shrink-0">
            <div className="mb-3 rounded-xl border border-border/60 bg-card px-4 py-3 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{stageLabel(column.stage)}</p>
                  <p className="text-xs text-muted-foreground">{column.opportunities.length} opportunities</p>
                </div>
                <div className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  {formatCurrencyShort(column.totalAmount)}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {column.opportunities.length > 0 ? (
                column.opportunities.map((opportunity) => (
                  <OpportunityCard key={opportunity.id} opportunity={opportunity} onClick={onOpportunityClick} />
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-border bg-background/70 px-4 py-6 text-center text-sm text-muted-foreground">
                  No opportunities in this stage
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}
