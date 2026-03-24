import type { Metadata } from 'next';
import { PartnersPageClient } from '@/components/partners/partners-page-client';

export const metadata: Metadata = {
  title: 'Partners | PIC InnovationOS',
};

export default function PartnersPage() {
  return <PartnersPageClient />;
}
