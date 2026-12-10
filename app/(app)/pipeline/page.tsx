import type { Metadata } from 'next';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { InnovationTypeSchema, PrismProjectStatusSchema, StageGateStageSchema } from '@/modules/projects/model';
import { PipelinePageContent } from '@/modules/projects/ui/PipelinePageContent';

export const metadata: Metadata = {
  title: 'Pipeline | PrismOS',
};

export default async function PipelinePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Chart links seed the filters (?stage=development&type=incremental&status=active&status=on-hold);
  // other values are ignored.
  const { stage, type, status } = await searchParams;
  const initialStage = StageGateStageSchema.safeParse(stage);
  const initialType = InnovationTypeSchema.safeParse(type);
  const initialStatuses = PrismProjectStatusSchema.array().safeParse(typeof status === 'string' ? [status] : status);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold tracking-tight">Pipeline</h1>
      <HydrationGate>
        {/* A new link starts the filters afresh: the key remounts the page when the query changes. */}
        <PipelinePageContent
          key={JSON.stringify([stage, type, status])}
          {...(initialStage.success && { initialStage: initialStage.data })}
          {...(initialType.success && { initialType: initialType.data })}
          {...(initialStatuses.success && { initialStatuses: initialStatuses.data })}
        />
      </HydrationGate>
    </div>
  );
}
