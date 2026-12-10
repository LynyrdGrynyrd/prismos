import type { Metadata } from 'next';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { IdeasPageContent } from '@/modules/ideas/ui/IdeasPageContent';

export const metadata: Metadata = { title: 'Ideas | PrismOS' };

export default function IdeasPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold font-display text-navy-800 dark:text-slate-100">Ideas Pipeline</h1>
      <HydrationGate>
        <IdeasPageContent />
      </HydrationGate>
    </div>
  );
}
