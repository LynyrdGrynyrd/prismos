/**
 * Shared gate-review decision metadata. Sourced once so `GateReviewForm`
 * (decision-button styling) and `GateReviewHistory` (badge styling) can't
 * drift apart silently.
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
    buttonClass: 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300',
  },
  'conditional-go': {
    label: 'Conditional Go',
    icon: (props) => createElement(ListChecks, { 'aria-hidden': true, className: props?.className ?? 'h-4 w-4' }),
    buttonClass: 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300',
    badgeClass: 'bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950 dark:text-teal-300',
  },
  kill: {
    label: 'Kill',
    icon: (props) => createElement(X, { 'aria-hidden': true, className: props?.className ?? 'h-4 w-4' }),
    buttonClass: 'border-red-500 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
    badgeClass: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300',
  },
  hold: {
    label: 'Hold',
    icon: (props) => createElement(Pause, { 'aria-hidden': true, className: props?.className ?? 'h-4 w-4' }),
    buttonClass: 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300',
  },
  recycle: {
    label: 'Recycle',
    icon: (props) => createElement(RefreshCw, { 'aria-hidden': true, className: props?.className ?? 'h-4 w-4' }),
    buttonClass: 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-300',
  },
};

export const GATE_REVIEW_DECISION_ORDER: GateReviewDecision[] = ['go', 'conditional-go', 'kill', 'hold', 'recycle'];
