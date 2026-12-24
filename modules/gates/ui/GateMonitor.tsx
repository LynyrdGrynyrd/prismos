'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, CalendarX, CirclePause, Flag, TrendingDown, type LucideIcon } from 'lucide-react';
import { useStore } from '@/composition/store';
import { reviewGate } from '@/modules/gates/model/decision-outcome';
import { monitorProject, type GateMonitorReading, type GateSignal } from '@/modules/gates/model/gate-monitor';
import type { GateSnapshot } from '@/modules/gates/model/gate-review';
import { PRISM_GATE_CUTOFF, PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import { isProductProject, type PrismProject } from '@/modules/projects/model';
import { flushQueuedPrismProjectWrites } from '@/modules/projects/state';
import { SPARK_POSITIVE } from '@/modules/strategy/model';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { formatCurrencyShort, formatDate, NO_VALUE, todayIso } from '@/shared/lib/format-utils';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { useGateReviews } from './GateConditions';
import { GateReviewDialog } from './GateReviewDialog';
import { allows } from '@/platform/auth/permissions';

const SIGNAL_ICON: Record<GateSignal['kind'], { Icon: LucideIcon; color: string }> = {
  'ecv-negative': { Icon: TrendingDown, color: 'text-warning' },
  'ecv-drop': { Icon: TrendingDown, color: 'text-warning' },
  'pi-drop': { Icon: TrendingDown, color: 'text-warning' },
  'ps-drop': { Icon: TrendingDown, color: 'text-warning' },
  'score-below': { Icon: TrendingDown, color: 'text-warning' },
  'spark-below': { Icon: TrendingDown, color: 'text-warning' },
  'next-gate-date-passed': { Icon: CalendarX, color: 'text-warning' },
  'gate-date-passed': { Icon: CalendarX, color: 'text-warning' },
  'conditions-overdue': { Icon: AlertTriangle, color: 'text-destructive' },
  'hold-age': { Icon: CirclePause, color: 'text-warning' },
  'mrl-lag': { Icon: AlertTriangle, color: 'text-warning' },
};

function signalText(signal: GateSignal): string {
  switch (signal.kind) {
    case 'ecv-negative':
      return 'ECV is negative';
    case 'ecv-drop':
      return `ECV down ${Math.round(-signal.change * 100)}% from plan`;
    case 'pi-drop':
      return `PI down ${Math.round(-signal.change * 100)}% from plan`;
    case 'ps-drop':
      return `${PS_PRISM_LABEL} down ${Math.round(-signal.change * 100)} points from plan`;
    case 'score-below':
      return `PRISM score ${signal.score.toFixed(1)}, below ${PRISM_GATE_CUTOFF}`;
    case 'spark-below':
      return `SPARK score ${signal.score.toFixed(1)}, below ${SPARK_POSITIVE}`;
    case 'next-gate-date-passed':
      return 'Next gate review date passed';
    case 'gate-date-passed':
      return `Gate ${signal.gate} date passed`;
    case 'conditions-overdue':
      return `${signal.count} ${signal.count === 1 ? 'condition' : 'conditions'} overdue`;
    case 'hold-age':
      return `On hold since ${formatDate(signal.since)}`;
    case 'mrl-lag':
      return `MRL lags TRL by ${signal.lag}`;
  }
}

function SignalList({ signals, label }: { signals: GateSignal[]; label: string }) {
  return (
    <ul aria-label={label} className="flex flex-col gap-1">
      {signals.map((signal) => {
        const { Icon, color } = SIGNAL_ICON[signal.kind];
        return (
          <li key={signal.kind} className="flex items-center gap-1.5 text-sm">
            <Icon className={`h-3.5 w-3.5 shrink-0 ${color}`} aria-hidden="true" />
            {signalText(signal)}
          </li>
        );
      })}
    </ul>
  );
}

/** "Review requested" with its date: a gate review asked for between gates (G-11). */
export function ReviewRequested({ date }: { date: string }) {
  return (
    <span role="status" className="inline-flex shrink-0 items-center gap-1 text-xs font-medium">
      <Flag className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      Review requested {formatDate(date)}
    </span>
  );
}

/**
 * Asks for a gate review, dated today; the next recorded decision clears the request. The button
 * gives way to the request's status, which takes focus, and a toast offers Undo (A-07).
 */
function RequestGateReview({ project }: { project: PrismProject }) {
  const updatePrismProject = useStore((s) => s.updatePrismProject);
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  const status = useRef<HTMLSpanElement>(null);
  const [requested, setRequested] = useState(false);
  useEffect(() => {
    if (requested) status.current?.focus();
  }, [requested, project.gateReviewRequestedAt]);

  if (project.gateReviewRequestedAt !== undefined) {
    return (
      <span ref={status} tabIndex={-1} className="shrink-0 rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        <ReviewRequested date={project.gateReviewRequestedAt} />
      </span>
    );
  }
  // The request is a change to the project, which the API takes from edit:projects only (D-02).
  if (!canEdit) return null;
  return (
    <Button
      size="sm"
      variant="outline"
      className="shrink-0"
      aria-label={`Request gate review for ${project.name}`}
      onClick={() => {
        setRequested(true);
        updatePrismProject(project.id, { gateReviewRequestedAt: todayIso() });
        void flushQueuedPrismProjectWrites().then((saved) => {
          if (!saved) return;
          toast.success(`Gate review requested for ${project.name}.`, {
            action: { label: 'Undo', onClick: () => updatePrismProject(project.id, { gateReviewRequestedAt: undefined }) },
          });
        });
      }}
    >
      Request gate review
    </Button>
  );
}

/** Dashboard card: the projects whose signals advise a gate review, most signals first, each with its decision to record. */
export function GateMonitorCard({ projects }: { projects: PrismProject[] }) {
  const { reviews, hydrated } = useGateReviews();
  const scorecards = useStore((s) => s.scorecards);
  const canDecide = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  // A decision can take a project off the list, with the button that opened its review.
  const card = useRef<HTMLDivElement>(null);
  const flagged = useMemo(() => {
    const today = todayIso();
    return projects
      .flatMap((project) => {
        const signals = monitorProject(project, reviews, today, scorecards)?.signals ?? [];
        const gate = reviewGate(project);
        return gate !== null && signals.length > 0 ? [{ project, gate, signals }] : [];
      })
      .toSorted((a, b) => b.signals.length - a.signals.length);
  }, [projects, reviews, scorecards]);
  // The list as it was when a review opened: recording can take its project off before the write lands.
  const [held, setHeld] = useState<typeof flagged | null>(null);
  const listed = held ?? flagged;
  if (!hydrated) return null;

  const count = listed.length;
  const title =
    count === 0 ? 'No project needs a gate review' : `${count} ${count === 1 ? 'project needs' : 'projects need'} a gate review`;
  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader>
        <div ref={card} tabIndex={-1} className="rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
          <SectionHeader title={title} />
        </div>
      </CardHeader>
      {count > 0 && (
        <CardContent>
          <ul aria-label="Projects to review" className="divide-y divide-border">
            {listed.map(({ project, gate, signals }) => (
              <li
                key={project.id}
                className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <Link href={`/pipeline/${project.id}`} className="font-medium hover:underline">
                    {project.name}
                  </Link>
                  <SignalList signals={signals} label={`Signals for ${project.name}`} />
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-3">
                  {project.gateReviewRequestedAt !== undefined && <ReviewRequested date={project.gateReviewRequestedAt} />}
                  {canDecide && (
                    <GateReviewDialog
                      projectId={project.id}
                      gate={gate}
                      onOpenChange={(open) => setHeld(open ? flagged : null)}
                      onFocusLost={() => card.current?.focus()}
                      trigger={
                        <Button size="sm" variant="outline" className="shrink-0" aria-label={`Record decision for ${project.name}`}>
                          Record decision
                        </Button>
                      }
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
          {listed.some(({ signals }) => signals.some((s) => s.kind === 'ps-drop')) && (
            <p className="mt-3 text-xs italic text-muted-foreground">{PS_DISCLAIMER}</p>
          )}
        </CardContent>
      )}
    </Card>
  );
}

/** "-44%" of a positive plan; nothing to compare against otherwise. */
function percentChange(plan: number | null, now: number | null): string {
  if (plan === null || now === null || plan <= 0) return NO_VALUE;
  const change = Math.round(((now - plan) / plan) * 100);
  return `${change > 0 ? '+' : ''}${change}%`;
}

/** "-2.5" in the metric's own points: the change between the two values as shown. */
function pointChange(plan: number | null, now: number | null, scale: number, decimals: number): string {
  if (plan === null || now === null) return NO_VALUE;
  const shown = (value: number) => Number((value * scale).toFixed(decimals));
  const change = shown(now) - shown(plan);
  return `${change > 0 ? '+' : ''}${change.toFixed(decimals)}`;
}

function PlanTable({ plan, now, fromToday }: Pick<GateMonitorReading, 'now' | 'fromToday'> & { plan: GateSnapshot }) {
  const show = (value: number | null, format: (v: number) => string) => (value === null ? NO_VALUE : format(value));
  const rows = [
    ['ECV', show(plan.ecv, formatCurrencyShort), show(now.ecv, formatCurrencyShort), percentChange(plan.ecv, now.ecv)],
    ['PI', show(plan.pi, (v) => v.toFixed(2)), show(now.pi, (v) => v.toFixed(2)), percentChange(plan.pi, now.pi)],
    [PS_PRISM_LABEL, show(plan.ps, (v) => formatPs(v * 100)), show(now.ps, (v) => formatPs(v * 100)), pointChange(plan.ps, now.ps, 100, 0)],
    ['PRISM score', show(plan.prismScore, (v) => v.toFixed(1)), show(now.prismScore, (v) => v.toFixed(1)), pointChange(plan.prismScore, now.prismScore, 1, 1)],
  ];
  // Money spent since the plan is back in both columns above; the last row leaves it out.
  const spent = fromToday.ecv !== null && now.ecv !== null && Math.round(fromToday.ecv - now.ecv) !== 0;
  if (spent) rows.push(['ECV without money spent', NO_VALUE, show(fromToday.ecv, formatCurrencyShort), NO_VALUE]);
  return (
    <div className="flex flex-col gap-2">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th scope="col" className="pb-1 font-medium">Metric</th>
            <th scope="col" className="pb-1 text-right font-medium">Gate {plan.gateNumber} plan</th>
            <th scope="col" className="pb-1 text-right font-medium">Now</th>
            <th scope="col" className="pb-1 text-right font-medium">Change</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([metric, planned, current, change]) => (
            <tr key={metric}>
              <th scope="row" className="py-0.5 text-left font-medium">{metric}</th>
              <td className="py-0.5 text-right">{planned}</td>
              <td className="py-0.5 text-right">{current}</td>
              <td className="py-0.5 text-right">{change}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {(plan.ps !== null || now.ps !== null) && <p className="text-xs italic text-muted-foreground">{PS_DISCLAIMER}</p>}
    </div>
  );
}

/** Project page: the plan agreed at the last Go against now, the signals, and the request. */
export function GateMonitorPanel({ project }: { project: PrismProject }) {
  const { reviews, hydrated } = useGateReviews();
  const scorecards = useStore((s) => s.scorecards);
  const reading = useMemo(() => monitorProject(project, reviews, todayIso(), scorecards), [project, reviews, scorecards]);
  const requested = project.gateReviewRequestedAt !== undefined;
  // An AI-adoption project's plan holds no ECV, PI or Ps to compare (S-12).
  const plan = reading && isProductProject(project) ? reading.plan : null;
  if (!hydrated || !reading || (!plan && reading.signals.length === 0 && !requested)) return null;

  const { now, fromToday, signals } = reading;
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Gate Monitor</CardTitle>
        {(signals.length > 0 || requested) && <RequestGateReview project={project} />}
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        {plan && <PlanTable plan={plan.snapshot} now={now} fromToday={fromToday} />}
        {signals.length > 0 && <SignalList signals={signals} label="Signals" />}
      </CardContent>
    </Card>
  );
}
