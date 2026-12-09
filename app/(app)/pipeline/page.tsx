import type { Metadata } from 'next';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { PipelinePageContent } from '@/modules/projects/ui/PipelinePageContent';

export const metadata: Metadata = {
  title: 'Pipeline | PrismOS',
};

export default function PipelinePage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold tracking-tight">Pipeline</h1>
      <HydrationGate>
        <PipelinePageContent />
      </HydrationGate>
    </div>
  );
}
