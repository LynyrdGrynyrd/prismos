'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { AddOpportunityModal } from '@/components/funding-pipeline/add-opportunity-modal';
import { FundingKanban } from '@/components/funding-pipeline/funding-kanban';
import { OpportunityDetailDrawer } from '@/components/funding-pipeline/opportunity-detail-drawer';
import { PipelineStats } from '@/components/funding-pipeline/pipeline-stats';
import { Button } from '@/components/ui/button';
import { useStore } from '@/store';

export function FundingPipelinePageClient() {
  const opportunities = useStore((state) => state.fundingOpportunities);
  const addFundingOpportunity = useStore((state) => state.addFundingOpportunity);
  const weightedPipelineValue = useStore((state) => state.weightedPipelineValue);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedOpportunityId, setSelectedOpportunityId] = useState<string | null>(null);

  const sortedOpportunities = useMemo(
    () =>
      [...opportunities].sort((left, right) => {
        const leftDeadline = left.deadline ? Date.parse(left.deadline) : Number.POSITIVE_INFINITY;
        const rightDeadline = right.deadline ? Date.parse(right.deadline) : Number.POSITIVE_INFINITY;
        return leftDeadline - rightDeadline;
      }),
    [opportunities],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Funding Pipeline</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track prospective grants from discovery through award to support PIC&apos;s 2031 sustainability plan.
          </p>
        </div>

        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New Opportunity
        </Button>
      </div>

      <PipelineStats opportunities={sortedOpportunities} weightedValue={weightedPipelineValue()} />

      <FundingKanban opportunities={sortedOpportunities} onOpportunityClick={setSelectedOpportunityId} />

      <AddOpportunityModal open={createOpen} onOpenChange={setCreateOpen} onSubmit={addFundingOpportunity} />
      <OpportunityDetailDrawer opportunityId={selectedOpportunityId} onClose={() => setSelectedOpportunityId(null)} />
    </div>
  );
}
