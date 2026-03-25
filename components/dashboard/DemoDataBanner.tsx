'use client';

import { Info, Plus, Upload } from 'lucide-react';
import { useStore } from '@/store';
import { isDemoData } from '@/data/demo-portfolio';
import { Button } from '@/components/ui/button';

/**
 * Banner shown when the portfolio is using demo data.
 * "Exploring with sample data. [Start Fresh] [Import Your Own]"
 */
export function DemoDataBanner() {
  const prismPortfolio = useStore((s) => s.prismPortfolio);

  if (!prismPortfolio || !isDemoData(prismPortfolio.id)) {
    return null;
  }

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm dark:border-amber-800 dark:bg-amber-950"
    >
      <Info className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <span className="text-amber-800 dark:text-amber-200">
        Exploring with sample data from Cooper&apos;s published case studies.
      </span>
      <div className="flex gap-2 ml-auto">
        <Button
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          onClick={() => {
            // Phase 2: clear data and start fresh
            console.log('[DemoDataBanner] Start Fresh clicked');
          }}
        >
          <Plus className="mr-1 h-3 w-3" />
          Start Fresh
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          onClick={() => {
            // Phase 2: open import dialog
            console.log('[DemoDataBanner] Import Your Own clicked');
          }}
        >
          <Upload className="mr-1 h-3 w-3" />
          Import Your Own
        </Button>
      </div>
    </div>
  );
}
