import type { StatusTone } from '@/shared/components/StatusBadge';
import type { PrismProjectStatus } from '@/modules/projects/model';

/** The one status color per project status: every status badge and the Portfolio Map read it. */
export const PROJECT_STATUS_TONE: Record<PrismProjectStatus, StatusTone> = {
  active: 'neutral',
  'on-hold': 'warning',
  'red-flag': 'danger',
  killed: 'neutral',
  completed: 'success',
};
