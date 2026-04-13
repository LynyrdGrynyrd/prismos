import type { Metadata } from 'next';
import { FinancialModelingView } from '@/components/financials/FinancialModelingView';

export const metadata: Metadata = {
  title: 'Financial Modeling | PrismOS',
};

export default async function FinancialsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <FinancialModelingView projectId={id} />;
}
