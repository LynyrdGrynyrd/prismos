import type { Metadata } from 'next';
import { IdeasPageContent } from '@/modules/ideas/ui/IdeasPageContent';

export const metadata: Metadata = { title: 'Ideas | PrismOS' };

export default function IdeasPage() {
  return <IdeasPageContent />;
}
