import type { Metadata } from 'next';
import { RiskPageClient } from '@/components/risk/risk-page-client';

export const metadata: Metadata = {
  title: 'Risk & Compliance | PIC InnovationOS',
};

export default function RiskPage() {
  return <RiskPageClient />;
}
