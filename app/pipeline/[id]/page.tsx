import type { Metadata } from 'next';
import { ProjectDetailView } from '@/components/pipeline/ProjectDetailView';

export const metadata: Metadata = {
  title: 'Project Detail | PrismOS',
};

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProjectDetailView projectId={id} />;
}
