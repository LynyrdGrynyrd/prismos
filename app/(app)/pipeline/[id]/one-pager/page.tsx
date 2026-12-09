import type { Metadata } from 'next';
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
  return <GateOnePager projectId={id} />;
}
