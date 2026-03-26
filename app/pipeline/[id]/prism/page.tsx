import type { Metadata } from 'next';
import { PrismScoringView } from '@/components/prism/PrismScoringView';

export const metadata: Metadata = {
  title: 'PRISM Scoring | PrismOS',
};

export default async function PrismScoringPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PrismScoringView projectId={id} />;
}
