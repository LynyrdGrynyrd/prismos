import type { Metadata } from 'next';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { GateOnePager } from '@/modules/gates/ui/GateOnePager';

export const metadata: Metadata = {
  title: 'Gate One-Pager | PrismOS',
};

export default async function GateOnePagerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <HydrationGate>
      <GateOnePager projectId={id} />
    </HydrationGate>
  );
}
