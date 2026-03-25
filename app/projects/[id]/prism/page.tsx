'use client';

import { use } from 'react';
import { PrismScoringView } from '@/components/prism/PrismScoringView';

export default function PrismScoringPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <div className="container mx-auto max-w-7xl px-4 py-6">
      <PrismScoringView projectId={id} />
    </div>
  );
}
