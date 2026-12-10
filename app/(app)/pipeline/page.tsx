import type { Metadata } from 'next';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { InnovationTypeSchema, StageGateStageSchema } from '@/modules/projects/model';
import { PipelinePageContent } from '@/modules/projects/ui/PipelinePageContent';

export const metadata: Metadata = {
  title: 'Pipeline | PrismOS',
};

export default async function PipelinePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Chart links seed the filters (?stage=development&type=incremental); other values are ignored.
  const { stage, type } = await searchParams;
  const initialStage = StageGateStageSchema.safeParse(stage);
  const initialType = InnovationTypeSchema.safeParse(type);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold tracking-tight">Pipeline</h1>
      <HydrationGate>
        <PipelinePageContent
          {...(initialStage.success && { initialStage: initialStage.data })}
          {...(initialType.success && { initialType: initialType.data })}
        />
      </HydrationGate>
    </div>
  );
}
