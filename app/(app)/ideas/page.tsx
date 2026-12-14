import type { Metadata } from 'next';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { StoredIdeasPageContent } from '@/composition/data/ui/StoredIdeasPageContent';
import { PageHeader } from '@/shared/components/PageHeader';

export const metadata: Metadata = { title: 'Ideas | PrismOS' };

export default function IdeasPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Ideas Pipeline" />
      <HydrationGate>
        <StoredIdeasPageContent />
      </HydrationGate>
    </div>
  );
}
