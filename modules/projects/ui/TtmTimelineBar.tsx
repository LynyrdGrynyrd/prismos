'use client';

import { useMemo } from 'react';
import { useStore } from '@/composition/store';
import { calculateProjectTtm } from '@/modules/projects/model/time-to-market';

interface Props {
  projectId: string;
}

export function TtmTimelineBar({ projectId }: Props) {
  const project = useStore(s => s.prismProjects.find(p => p.id === projectId));

  const ttm = useMemo(
    () => (project != null ? calculateProjectTtm(project) : null),
    [project],
  );

  if (project == null || ttm == null) {
    return (
      <p className="text-sm text-muted-foreground">No project data</p>
    );
  }

  // Launched
  if (ttm.actualDays != null) {
    return (
      <div className="space-y-2">
        <p className="text-sm font-medium">
          Launched in <span className="font-bold">{ttm.actualDays} days</span>
        </p>
        {ttm.projectedDays != null && (
          <p className="text-xs text-muted-foreground">
            Projected: {ttm.projectedDays} days
            {ttm.slippageDays != null && ttm.slippageDays !== 0 && (
              <span className={ttm.slippageDays > 0 ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-400'}>
                {' '}({ttm.slippageDays > 0 ? '+' : ''}{ttm.slippageDays}d vs target)
              </span>
            )}
          </p>
        )}
      </div>
    );
  }

  // No target date
  if (ttm.projectedDays == null) {
    return (
      <p className="text-sm text-muted-foreground">No launch date set</p>
    );
  }

  // In-progress with target date
  const today = new Date();
  const start = new Date(project.createdAt);
  const elapsedDays = Math.max(0, Math.round((today.getTime() - start.getTime()) / 86_400_000));
  const progressRatio = elapsedDays / ttm.projectedDays;
  const isBehind = progressRatio > 1;
  const cappedPct = Math.min(progressRatio * 100, 100);
  const overflowPct = isBehind ? Math.min((progressRatio - 1) * 100, 30) : 0;

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{elapsedDays}d elapsed</span>
        <span>{ttm.projectedDays}d target</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={elapsedDays}
        aria-valuemin={0}
        aria-valuemax={ttm.projectedDays}
        aria-label={`${elapsedDays} of ${ttm.projectedDays} projected days elapsed`}
        className="relative h-3 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={`h-full rounded-full transition-all ${isBehind ? 'bg-red-500' : 'bg-emerald-500'}`}
          style={{ width: `${cappedPct + overflowPct}%` }}
        />
      </div>
      {isBehind && (
        <p className="text-xs font-medium text-red-600 dark:text-red-400">
          Behind schedule by {elapsedDays - ttm.projectedDays}d
        </p>
      )}
    </div>
  );
}
