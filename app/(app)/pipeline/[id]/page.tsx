import type { Metadata } from 'next';
import { AgentChanges } from '@/composition/agent-changes/AgentChanges';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { ProjectDetailView } from '@/modules/projects/ui/project-page/ProjectDetailView';

export const metadata: Metadata = {
  title: 'Project Detail | Pippin',
};

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <HydrationGate>
      <ProjectDetailView projectId={id} agentChanges={<AgentChanges projectId={id} />} />
    </HydrationGate>
  );
}
