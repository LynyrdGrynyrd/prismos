import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MATERIALS_GATE_REVIEWS, MATERIALS_PROJECTS } from '@/composition/demo/demo-materials';
import { CaseStudy } from '@/modules/onboarding/ui/CaseStudy';
import { FLAGSHIP_ID } from '@/modules/onboarding/ui/flagship';

export const metadata: Metadata = {
  title: 'Case Study | PrismOS',
};

/** The flagship from the static sample data, not the visitor's storage, so it shows at once and never changes. */
export default function CaseStudyPage() {
  const project = MATERIALS_PROJECTS.find((p) => p.id === FLAGSHIP_ID);
  if (!project) notFound();
  return <CaseStudy project={project} reviews={MATERIALS_GATE_REVIEWS.filter((r) => r.projectId === FLAGSHIP_ID)} />;
}
