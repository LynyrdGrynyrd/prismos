import type { Metadata } from 'next';
import { FundingPageClient } from '@/components/reference/funding-page-client';

export const metadata: Metadata = {
  title: 'Funding Sources | PIC InnovationOS',
};

export default function FundingPage() {
  return <FundingPageClient />;
}
