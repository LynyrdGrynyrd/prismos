import type { Metadata } from 'next';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { ProjectDetailView } from '@/modules/projects/ui/project-page/ProjectDetailView';

export const metadata: Metadata = {
  title: 'Project Detail | PrismOS',
};

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <HydrationGate>
      <ProjectDetailView projectId={id} />
    </HydrationGate>
  );
}
