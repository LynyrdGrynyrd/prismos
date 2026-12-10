import type { Metadata } from 'next';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { FinancialModelingView } from '@/modules/financials/ui/FinancialModelingView';

export const metadata: Metadata = {
  title: 'Financial Modeling | PrismOS',
};

export default async function FinancialsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <HydrationGate>
      <FinancialModelingView projectId={id} />
    </HydrationGate>
  );
}
