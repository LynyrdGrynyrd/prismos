import type { Metadata } from 'next';
import { InfrastructurePageClient } from '@/components/reference/infrastructure-page-client';

export const metadata: Metadata = {
  title: 'Infrastructure | PIC InnovationOS',
};

export default function InfrastructurePage() {
  return <InfrastructurePageClient />;
}
