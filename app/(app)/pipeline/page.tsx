import type { Metadata } from 'next';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { PipelinePageContent } from '@/modules/projects/ui/PipelinePageContent';
import { PageHeader } from '@/shared/components/PageHeader';

export const metadata: Metadata = {
  title: 'Pipeline | PrismOS',
};

/** The view (search, filters, sort) is in the query string, which the content reads (`readPipelineView`). */
export default function PipelinePage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Pipeline" />
      <HydrationGate>
        <PipelinePageContent />
      </HydrationGate>
    </div>
  );
}
