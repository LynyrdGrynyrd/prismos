'use client';

import { use } from 'react';
import { FinancialModelingView } from '@/components/financials/FinancialModelingView';

export default function FinancialsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <div className="container mx-auto max-w-7xl px-4 py-6">
      <FinancialModelingView projectId={id} />
    </div>
  );
}
