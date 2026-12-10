'use client';

import { useEffect } from 'react';
import { useShallow } from 'zustand/shallow';
import { AlertTriangle, Check, Clock, type LucideIcon } from 'lucide-react';
import { useStore } from '@/composition/store';
import {
  conditionStatus,
  linkedCustomer,
  projectConditions,
  type ConditionStatus,
} from '@/modules/gates/model/gate-conditions';
import type { GateCondition, GateReviewRecord } from '@/modules/gates/model/gate-review';
import { isActiveProject, type PrismProject } from '@/modules/projects/model';
import { formatDate, labelize } from '@/shared/lib/format-utils';

/** Today in the user's time zone, as YYYY-MM-DD: a condition is overdue once its due date is before it. */
export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

const STATUS: Record<ConditionStatus, { label: string; Icon: LucideIcon; iconClass: string }> = {
  met: { label: 'Met', Icon: Check, iconClass: 'text-emerald-600 dark:text-emerald-400' },
  open: { label: 'Open', Icon: Clock, iconClass: 'text-muted-foreground' },
  overdue: { label: 'Overdue', Icon: AlertTriangle, iconClass: 'text-[var(--viz-critical)]' },
};

export function ConditionStatusLabel({ status }: { status: ConditionStatus }) {
  const { label, Icon, iconClass } = STATUS[status];
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium">
      <Icon className={`h-3.5 w-3.5 shrink-0 ${iconClass}`} aria-hidden="true" />
      {label}
    </span>
  );
}

/** The condition, its owner and due date, and the customer stage that meets it when linked. */
export function ConditionText({
  condition,
  project,
}: {
  condition: GateCondition;
  project: Pick<PrismProject, 'customerQualifications'>;
}) {
  const customer = linkedCustomer(condition, project);
  return (
    <span className="min-w-0">
      <span className="font-medium">{condition.text}</span>
      <span className="text-muted-foreground">
        {' '}· {condition.owner} · Due {formatDate(condition.dueDate)}
        {customer && condition.qualificationLink && ` · Met when ${customer.customer} reaches ${labelize(condition.qualificationLink.stage)}`}
      </span>
    </span>
  );
}

/** Every gate review, loading them first if no screen has yet. */
export function useGateReviews(): { reviews: GateReviewRecord[]; hydrated: boolean } {
  const { reviews, hydrated, loadGateReviews } = useStore(
    useShallow((s) => ({ reviews: s.gateReviews, hydrated: s.isGateReviewsHydrated, loadGateReviews: s.loadGateReviews })),
  );
  useEffect(() => {
    if (!hydrated) void loadGateReviews();
  }, [hydrated, loadGateReviews]);
  return { reviews, hydrated };
}

/** "1 condition overdue", or "2 conditions open" when none is overdue, for a project still running. */
export function ConditionsBadge({ project, className = '' }: { project: PrismProject; className?: string }) {
  const { reviews } = useGateReviews();

  if (!isActiveProject(project)) return null;
  const today = todayIso();
  const statuses = projectConditions(reviews, project.id).map(({ condition }) => conditionStatus(condition, project, today));
  const overdue = statuses.filter((s) => s === 'overdue').length;
  const open = statuses.filter((s) => s === 'open').length;
  if (overdue === 0 && open === 0) return null;

  const [count, status] = overdue > 0 ? [overdue, 'overdue' as const] : [open, 'open' as const];
  const { Icon, iconClass } = STATUS[status];
  return (
    <span className={`flex items-center gap-1 text-xs font-medium ${className}`}>
      <Icon className={`h-3.5 w-3.5 shrink-0 ${iconClass}`} aria-hidden="true" />
      {`${count} ${count === 1 ? 'condition' : 'conditions'} ${status}`}
    </span>
  );
}
