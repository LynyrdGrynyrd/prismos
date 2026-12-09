/**
 * Pipeline gridlock detector — pure function, no side effects.
 * Implements Cooper's "portfolio gridlock" concept: too many active projects
 * starves each of resources, degrading speed and quality across the board.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA. §Resource Gridlock.
 */

import type { PrismProject } from '@/modules/projects/model';
import { isActiveProject } from '@/modules/projects/model';

export interface GridlockResult {
  activeCount: number;
  threshold: number;
  isGridlocked: boolean;
  severity: 'ok' | 'warning' | 'critical';
  message: string;
}


/**
 * Detect pipeline gridlock by comparing active project count against a capacity threshold.
 *
 * Severity bands:
 * - ok:       activeCount <= threshold
 * - warning:  activeCount <= threshold × 1.25
 * - critical: activeCount >  threshold × 1.25
 *
 * A threshold <= 0 is treated as 1 to prevent division-by-zero and nonsensical bounds.
 */
export function detectGridlock(
  projects: PrismProject[],
  threshold: number
): GridlockResult {
  const safeThreshold = Math.max(1, Math.floor(threshold));
  const activeCount = projects.filter(isActiveProject).length;
  const warningBound = safeThreshold * 1.25;

  let severity: GridlockResult['severity'];
  let message: string;

  if (activeCount <= safeThreshold) {
    severity = 'ok';
    message = `Portfolio is within capacity (${activeCount}/${safeThreshold} active projects).`;
  } else if (activeCount <= warningBound) {
    severity = 'warning';
    message = `Portfolio is slightly over capacity (${activeCount}/${safeThreshold}). Resources may be stretched.`;
  } else {
    severity = 'critical';
    message = `Portfolio is gridlocked (${activeCount}/${safeThreshold}). Excess active projects will degrade speed and quality across the board.`;
  }

  return {
    activeCount,
    threshold: safeThreshold,
    isGridlocked: activeCount > safeThreshold,
    severity,
    message,
  };
}
