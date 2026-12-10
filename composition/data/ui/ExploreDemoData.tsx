'use client';

import { useContext, useState } from 'react';
import { Database } from 'lucide-react';
import { useStore } from '@/composition/store';
import { findDemoSet } from '@/composition/demo/demo-set-index';
import { WelcomeDismissContext } from '@/modules/onboarding/ui/EmptyStateActions';
import { Button } from '@/shared/ui/button';
import { applyReplaceAll, ReplaceAllDialog, type ReplaceAllRequest } from './ReplaceAllDialog';

/**
 * The welcome card's Explore Demo Data button. With a demo already showing it just closes the
 * card. Otherwise it loads the first demo set: at once when there is nothing to lose, after
 * the replace-all dialog when there is.
 */
export function ExploreDemoData() {
  const dismiss = useContext(WelcomeDismissContext);
  const [request, setRequest] = useState<ReplaceAllRequest | null>(null);
  const showingDemo = useStore((s) => s.prismPortfolio !== null && findDemoSet(s.prismPortfolio.id) !== undefined);

  async function handleClick(): Promise<void> {
    if (showingDemo) {
      dismiss();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    // These load only on the pages that show them, so load them here or they count as empty.
    const { loadGateReviews, loadScenarios, loadPostLaunchReviews } = useStore.getState();
    await Promise.all([loadGateReviews(), loadScenarios(), loadPostLaunchReviews()]);
    const s = useStore.getState();
    const isEmpty =
      s.prismProjects.length + s.prismIdeas.length + s.gateReviews.length + s.postLaunchReviews.length + s.scenarios.length ===
      0;
    const [demo] = (await import('@/composition/demo/demo-sets')).DEMO_SETS;
    const next: ReplaceAllRequest = {
      title: `Replace all data with ${demo.label}?`,
      confirmLabel: 'Replace all data',
      snapshot: {
        projects: demo.projects,
        ideas: demo.ideas,
        portfolio: demo.portfolio,
        gateReviews: demo.gateReviews,
        postLaunchReviews: [],
        scenarios: [],
      },
      done: `${demo.label} loaded`,
      failed: 'Failed to load demo data.',
    };
    if (!isEmpty) {
      setRequest(next);
      return;
    }
    if (await applyReplaceAll(next)) dismiss();
  }

  return (
    <>
      <Button variant="outline" className="h-auto flex-col gap-2 py-4" onClick={() => void handleClick()}>
        <Database className="h-5 w-5 text-navy-800 dark:text-slate-300" />
        <span className="font-medium">Explore Demo Data</span>
      </Button>
      <ReplaceAllDialog request={request} onClose={() => setRequest(null)} onApplied={dismiss} />
    </>
  );
}
