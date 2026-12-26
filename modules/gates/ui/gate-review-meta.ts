/**
 * Shared gate-review decision metadata. Sourced once so `GateReviewForm`
 * (decision-button styling) and `GateReviewHistory` (badge styling) can't
 * drift apart silently. Go, Kill, Hold and Recycle take the state tones (success, danger, warning,
 * info); Conditional Go keeps its own teal, as the one decision with no state of its own.
 */

import type { ReactNode } from 'react';
import { Check, ListChecks, Pause, RefreshCw, X } from 'lucide-react';
import { createElement } from 'react';
import type { GateReviewDecision, GateReviewRecord } from '@/modules/gates/model/gate-review';
import { KILL_REASON_LABELS } from '@/modules/projects/model';

export interface DecisionMeta {
  label: string;
  /** Returns a fresh React element so callers can size/style icons independently. */
  icon: (props?: { className?: string }) => ReactNode;
  /** Tailwind classes for the form's segmented-button fill (selected state). */
  buttonClass: string;
  /** Tailwind classes for the history-card decision badge. */
  badgeClass: string;
}

export const GATE_REVIEW_DECISION_META: Record<GateReviewDecision, DecisionMeta> = {
  go: {
    label: 'Go',
    icon: (props) => createElement(Check, { 'aria-hidden': true, className: props?.className ?? 'h-4 w-4' }),
    buttonClass: 'border-success bg-success/10 text-success',
    badgeClass: 'border-success/40 bg-success/10 text-success',
  },
  'conditional-go': {
    label: 'Conditional Go',
    icon: (props) => createElement(ListChecks, { 'aria-hidden': true, className: props?.className ?? 'h-4 w-4' }),
    buttonClass: 'border-conditional bg-conditional/10 text-conditional',
    badgeClass: 'bg-conditional/10 text-conditional border-conditional/30',
  },
  kill: {
    label: 'Kill',
    icon: (props) => createElement(X, { 'aria-hidden': true, className: props?.className ?? 'h-4 w-4' }),
    buttonClass: 'border-destructive bg-destructive/10 text-destructive',
    badgeClass: 'border-destructive/40 bg-destructive/10 text-destructive',
  },
  hold: {
    label: 'Hold',
    icon: (props) => createElement(Pause, { 'aria-hidden': true, className: props?.className ?? 'h-4 w-4' }),
    buttonClass: 'border-warning bg-warning/10 text-warning',
    badgeClass: 'border-warning/40 bg-warning/10 text-warning',
  },
  recycle: {
    label: 'Recycle',
    icon: (props) => createElement(RefreshCw, { 'aria-hidden': true, className: props?.className ?? 'h-4 w-4' }),
    buttonClass: 'border-info bg-info/10 text-info',
    badgeClass: 'border-info/40 bg-info/10 text-info',
  },
};

export const GATE_REVIEW_DECISION_ORDER: GateReviewDecision[] = ['go', 'conditional-go', 'kill', 'hold', 'recycle'];

/** A recorded decision in words. A Kill gives the reason the meeting gave: "Kill: licensed out". */
export function decisionText({ decision, after }: Pick<GateReviewRecord, 'decision' | 'after'>): string {
  const { label } = GATE_REVIEW_DECISION_META[decision];
  return after?.killReason ? `${label}: ${KILL_REASON_LABELS[after.killReason].toLowerCase()}` : label;
}

/** The printed page of one recorded review, gate or post-launch, beside the sheet for the coming gate. */
export function reviewSheetPath(projectId: string, reviewId: string): string {
  return `/pipeline/${projectId}/one-pager?review=${encodeURIComponent(reviewId)}`;
}
