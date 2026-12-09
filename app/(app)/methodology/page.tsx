import type { Metadata } from 'next';
import { MethodologyHub } from '@/components/methodology/MethodologyHub';

export const metadata: Metadata = {
  title: 'Methodology Hub | PrismOS',
  description:
    "Interactive reference for Cooper's NPD frameworks — PRISM, ECV, Strategic Buckets, and more.",
};

export default function MethodologyPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Methodology Hub</h1>
      </div>

      <MethodologyHub />
    </div>
  );
}
