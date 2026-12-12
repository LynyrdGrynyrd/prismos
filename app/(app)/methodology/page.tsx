import type { Metadata } from 'next';
import { MethodologyHub } from '@/modules/methodology/ui/MethodologyHub';
import { PageHeader } from '@/shared/components/PageHeader';

export const metadata: Metadata = {
  title: 'Methodology Hub | PrismOS',
  description:
    "Interactive reference for Cooper's NPD frameworks — PRISM, ECV, Strategic Buckets, and more.",
};

export default function MethodologyPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Methodology Hub" />

      <MethodologyHub />
    </div>
  );
}
