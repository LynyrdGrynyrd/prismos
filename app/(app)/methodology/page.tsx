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
        <p className="mt-1 text-sm text-muted-foreground">
          Interactive reference for the innovation frameworks behind PrismOS.
          Each framework page explains the theory, shows the formula, and links
          to the relevant tool.
        </p>
      </div>

      <MethodologyHub />
    </div>
  );
}
