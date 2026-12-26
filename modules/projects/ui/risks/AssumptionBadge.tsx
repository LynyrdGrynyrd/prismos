import { StatusBadge } from '@/shared/components/StatusBadge';
import type { ProjectAssumption } from '@/modules/projects/model';

/** Where an assumption stands, as a badge: Untested, Held up or Proved wrong. */
export function AssumptionBadge({ assumption: { result } }: { assumption: Pick<ProjectAssumption, 'result'> }) {
  if (!result) return <StatusBadge tone="neutral">Untested</StatusBadge>;
  return result.held ? <StatusBadge tone="success">Held up</StatusBadge> : <StatusBadge tone="warning">Proved wrong</StatusBadge>;
}
