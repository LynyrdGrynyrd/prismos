import type { Metadata } from 'next';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { PrismScoringView } from '@/modules/prism/ui/PrismScoringView';

export const metadata: Metadata = {
  // PRISM, or SPARK for an AI-adoption project (S-11): the server cannot tell which.
  title: 'Project Scoring | PrismOS',
};

export default async function PrismScoringPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <HydrationGate>
      <PrismScoringView projectId={id} />
    </HydrationGate>
  );
}
