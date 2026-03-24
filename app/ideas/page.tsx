import type { Metadata } from 'next';
import { IdeasPageClient } from '@/components/ideas/ideas-page-client';

export const metadata: Metadata = {
  title: 'Ideas | PIC InnovationOS',
};

export default function IdeasPage() {
  return <IdeasPageClient />;
}
