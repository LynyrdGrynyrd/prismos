import type { Metadata } from 'next';
import { PipelinePageClient } from '@/components/pipeline/pipeline-page-client';

export const metadata: Metadata = {
  title: 'Pipeline | PIC InnovationOS',
};

export default function PipelinePage() {
  return <PipelinePageClient />;
}
