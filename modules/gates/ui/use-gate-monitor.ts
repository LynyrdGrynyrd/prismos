'use client';

import { useMemo } from 'react';
import { useStore } from '@/composition/store';
import { monitorProject, type GateMonitorReading } from '@/modules/gates/model/gate-monitor';
import type { PrismProject } from '@/modules/projects/model';
import { todayIso } from '@/shared/lib/format-utils';
import { useGateReviews } from './GateConditions';

/**
 * What the gate monitor reads on a project today, for its page, its gate review form and its one-pager,
 * so all three show one list. Null where no gate review is ahead, and until the reviews have loaded.
 */
export function useGateMonitor(project: PrismProject): GateMonitorReading | null {
  const { reviews, hydrated } = useGateReviews();
  const scorecards = useStore((s) => s.scorecards);
  return useMemo(
    () => (hydrated ? monitorProject(project, reviews, todayIso(), scorecards) : null),
    [project, reviews, hydrated, scorecards],
  );
}
