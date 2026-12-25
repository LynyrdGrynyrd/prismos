'use client';

import { useState } from 'react';
import { Database } from 'lucide-react';
import { useStore } from '@/composition/store';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { Button } from '@/shared/ui/button';
import { applyReplaceAll, ReplaceAllDialog } from './ReplaceAllDialog';
import { demoRequest, type ReplaceAllRequest } from './replace-all-requests';

/**
 * The first-visit strip's Load Sample Data button, shown over an empty portfolio. It loads the
 * first demo set: at once when there is nothing to lose, after the replace-all dialog when
 * there is (ideas, reviews, scenarios or objectives without projects).
 */
export function ExploreDemoData() {
  const [request, setRequest] = useState<ReplaceAllRequest | null>(null);

  async function handleClick(): Promise<void> {
    // Reviews and scenarios load only on the pages that show them. What cannot be read counts as data to lose: ask.
    await reloadSharedData();
    const s = useStore.getState();
    const isEmpty =
      s.loadFailures.length +
        s.prismProjects.length +
        s.prismIdeas.length +
        s.gateReviews.length +
        s.postLaunchReviews.length +
        s.scenarios.length +
        s.objectives.length +
        s.scorecards.length ===
      0;
    const [demo] = (await import('@/composition/demo/demo-sets')).DEMO_SETS;
    const next = demoRequest(demo);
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
