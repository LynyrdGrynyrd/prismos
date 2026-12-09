import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { FrameworkDetail } from '@/modules/methodology/ui/FrameworkDetail';
import { getFrameworkById, METHODOLOGY_FRAMEWORKS } from '@/modules/methodology/model/methodology-frameworks';

interface Props {
  params: Promise<{ frameworkId: string }>;
}

export async function generateStaticParams() {
  return METHODOLOGY_FRAMEWORKS.map((f) => ({ frameworkId: f.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { frameworkId } = await params;
  const framework = getFrameworkById(frameworkId);
  if (!framework) return { title: 'Not Found | PrismOS' };
  return {
    title: `${framework.shortName} | Methodology | PrismOS`,
    description: framework.description,
  };
}

export default async function FrameworkPage({ params }: Props) {
  const { frameworkId } = await params;
  const framework = getFrameworkById(frameworkId);
  if (!framework) notFound();
  return <FrameworkDetail framework={framework} />;
}
