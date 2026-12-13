'use client';

import { useState } from 'react';
import { Database } from 'lucide-react';
import { useStore } from '@/composition/store';
import { Button } from '@/shared/ui/button';
import { demoSnapshot } from '@/composition/data/replace-all-snapshot';
import { applyReplaceAll, ReplaceAllDialog, type ReplaceAllRequest } from './ReplaceAllDialog';

/**
 * The first-visit strip's Load Sample Data button, shown over an empty portfolio. It loads the
 * first demo set: at once when there is nothing to lose, after the replace-all dialog when
 * there is (ideas, reviews, scenarios or objectives without projects).
 */
export function ExploreDemoData() {
  const [request, setRequest] = useState<ReplaceAllRequest | null>(null);

  async function handleClick(): Promise<void> {
    // These load only on the pages that show them, so load them here or they count as empty.
    // Reloading one that is already loaded could drop an edit still being saved, as in the export.
    const loading = useStore.getState();
    await Promise.all([
      loading.isGateReviewsHydrated || loading.loadGateReviews(),
      loading.isPostLaunchReviewsHydrated || loading.loadPostLaunchReviews(),
      loading.isScenariosHydrated || loading.loadScenarios(),
    ]);
    const s = useStore.getState();
    const isEmpty =
      s.prismProjects.length +
        s.prismIdeas.length +
        s.gateReviews.length +
        s.postLaunchReviews.length +
        s.scenarios.length +
        s.objectives.length +
        s.scorecards.length ===
      0;
    const [demo] = (await import('@/composition/demo/demo-sets')).DEMO_SETS;
    const next: ReplaceAllRequest = {
      title: `Replace all data with ${demo.label}?`,
      confirmLabel: 'Replace all data',
      snapshot: demoSnapshot(demo),
      done: `${demo.label} loaded`,
      failed: 'Failed to load demo data.',
    };
    if (!isEmpty) {
      setRequest(next);
      return;
    }
    await applyReplaceAll(next);
  }

  return (
    <>
      <Button variant="outline" size="sm" className="h-7 gap-1 px-2 text-xs [&_svg]:size-3" onClick={() => void handleClick()}>
        <Database aria-hidden="true" />
        Load Sample Data
      </Button>
      <ReplaceAllDialog request={request} onClose={() => setRequest(null)} />
    </>
  );
}
