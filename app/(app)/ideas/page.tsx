import type { Metadata } from 'next';
import { IdeasPageContent } from '@/components/ideas/IdeasPageContent';

export const metadata: Metadata = { title: 'Ideas | PrismOS' };

export default function IdeasPage() {
  return <IdeasPageContent />;
}
