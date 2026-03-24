import type { Metadata } from 'next';
import { FundingPipelinePageClient } from '@/components/funding-pipeline/funding-pipeline-page-client';

export const metadata: Metadata = {
  title: 'Funding Pipeline | PIC InnovationOS',
};

export default function FundingPipelinePage() {
  return <FundingPipelinePageClient />;
}
