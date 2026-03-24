import type { Metadata } from 'next';
import { ImpactPageClient } from '@/components/impact/impact-page-client';

export const metadata: Metadata = {
  title: 'Impact Ledger | PIC InnovationOS',
};

export default function ImpactPage() {
  return <ImpactPageClient />;
}
