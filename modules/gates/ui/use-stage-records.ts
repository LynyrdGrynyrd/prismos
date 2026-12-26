'use client';

import { useMemo } from 'react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { finishedCount, stageRecords, type StageRecord } from '@/modules/gates/model/stage-record';
import { useGateReviews } from './GateConditions';
import { usePostLaunchReviews } from './use-post-launch-reviews';

/** The record of each stage some project has left; none until the projects and both kinds of review are in, since a count without them would be wrong. */
export function useStageRecords(): StageRecord[] {
  const { isHydrated, projects } = useStore(useShallow((s) => ({ isHydrated: s.isHydrated, projects: s.prismProjects })));
  const gates = useGateReviews();
  const launches = usePostLaunchReviews();
  const isLoaded = isHydrated && gates.hydrated && launches.hydrated;
  return useMemo(
    () => (isLoaded ? stageRecords(projects, gates.reviews, launches.reviews).filter((record) => finishedCount(record) > 0) : []),
    [isLoaded, projects, gates.reviews, launches.reviews],
  );
}
