import type { Metadata } from 'next';
import { GovernancePageClient } from '@/components/governance/governance-page-client';

export const metadata: Metadata = {
  title: 'Governance | PIC InnovationOS',
};

export default function GovernancePage() {
  return <GovernancePageClient />;
}
