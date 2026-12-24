import type { Metadata } from 'next';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { GateOnePager } from '@/modules/gates/ui/GateOnePager';

export const metadata: Metadata = {
  title: 'Gate One-Pager | PrismOS',
};

export default async function GateOnePagerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ review?: string | string[] }>;
}) {
  const { id } = await params;
  // `?review=<id>` prints that recorded review; without it, the sheet for the coming gate.
  const { review } = await searchParams;
  return (
    <HydrationGate>
      <GateOnePager projectId={id} reviewId={typeof review === 'string' ? review : undefined} />
    </HydrationGate>
  );
}
