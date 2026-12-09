import type { Metadata } from 'next';
import { PipelinePageContent } from '@/modules/projects/ui/PipelinePageContent';

export const metadata: Metadata = {
  title: 'Pipeline | PrismOS',
};

export default function PipelinePage() {
  return <PipelinePageContent />;
}
