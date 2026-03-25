'use client';

import { use } from 'react';
import { ProjectDetailView } from '@/components/pipeline/ProjectDetailView';

export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <div className="container mx-auto max-w-7xl px-4 py-6">
      <ProjectDetailView projectId={id} />
    </div>
  );
}
