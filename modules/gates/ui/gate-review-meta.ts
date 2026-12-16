/**
 * Shared gate-review decision metadata. Sourced once so `GateReviewForm`
 * (decision-button styling) and `GateReviewHistory` (badge styling) can't
 * drift apart silently. Go, Kill, Hold and Recycle take the state tones (success, danger, warning,
 * info); Conditional Go keeps its own teal, as the one decision with no state of its own.
 */

import type { ReactNode } from 'react';
import { Check, ListChecks, Pause, RefreshCw, X } from 'lucide-react';
import { createElement } from 'react';
import type { GateReviewDecision } from '@/modules/gates/model/gate-review';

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
    buttonClass: 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300',
    badgeClass: 'bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950 dark:text-teal-300 dark:border-teal-800',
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
