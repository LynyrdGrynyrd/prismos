import { Ban, CheckCircle, CirclePause, CirclePlay, Flag, Handshake, Split, type LucideIcon } from 'lucide-react';
import type { StatusTone } from '@/shared/components/StatusBadge';
import type { KillReason, PrismProjectStatus } from '@/modules/projects/model';

/** The one status color per project status: every status badge and the Portfolio Map read it. */
export const PROJECT_STATUS_TONE: Record<PrismProjectStatus, StatusTone> = {
  active: 'neutral',
  'on-hold': 'warning',
  'red-flag': 'danger',
  killed: 'neutral',
  completed: 'success',
};

/** One icon per status, no two alike: active and killed share the neutral tone. */
export const PROJECT_STATUS_ICON: Record<PrismProjectStatus, LucideIcon> = {
  active: CirclePlay,
  'on-hold': CirclePause,
  'red-flag': Flag,
  killed: Ban,
  completed: CheckCircle,
};

/** In place of the killed icon, for a project that goes on outside the portfolio (`wentElsewhere`). */
export const ELSEWHERE_ICON: Partial<Record<KillReason, LucideIcon>> = { 'licensed-out': Handshake, 'spun-out': Split };
