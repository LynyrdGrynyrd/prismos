'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Flag } from 'lucide-react';
import { useStore } from '@/composition/store';
import { reviewGate } from '@/modules/gates/model/decision-outcome';
import { monitorProject, type GateMonitorReading } from '@/modules/gates/model/gate-monitor';
import type { GateSnapshot } from '@/modules/gates/model/gate-review';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import { isProductProject, type PrismProject } from '@/modules/projects/model';
import { flushQueuedPrismProjectWrites } from '@/modules/projects/state';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { formatCurrencyShort, formatDate, NO_VALUE, todayIso } from '@/shared/lib/format-utils';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { useGateReviews } from './GateConditions';
import { GateReviewDialog } from './GateReviewDialog';
import { SignalList } from './SignalList';
import { useGateMonitor } from './use-gate-monitor';
import { allows } from '@/platform/auth/permissions';

/** "Review requested" with its date: a gate review asked for between gates. */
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
 * gives way to the request's status, which takes focus, and a toast offers Undo.
 */
function RequestGateReview({ project }: { project: PrismProject }) {
  const updatePrismProject = useStore((s) => s.updatePrismProject);
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  const status = useRef<HTMLSpanElement>(null);
  // Spent once: a colleague's later request must not take the focus from what is being typed.
  const refocus = useRef(false);
  useEffect(() => {
    if (!refocus.current || !status.current) return;
    refocus.current = false;
    status.current.focus();
  }, [project.gateReviewRequestedAt]);

  if (project.gateReviewRequestedAt !== undefined) {
    return (
      <span ref={status} tabIndex={-1} className="shrink-0 rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        <ReviewRequested date={project.gateReviewRequestedAt} />
      </span>
    );
  }
  // The request is a change to the project, which the API takes from edit:projects only.
  if (!canEdit) return null;
  return (
    <Button
      size="sm"
      variant="outline"
      className="shrink-0"
      aria-label={`Request gate review for ${project.name}`}
      onClick={() => {
        refocus.current = true;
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
                  <SignalList items={signals} label={`Signals for ${project.name}`} />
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

/**
 * The plan against now. Once money has been spent, now counts it, as the plan did, and the last rows
 * leave it out, which is the ECV and PI the rest of the app shows: each row says which it is.
 */
function PlanTable({ plan, now, fromToday, spentCounted }: Pick<GateMonitorReading, 'now' | 'fromToday' | 'spentCounted'> & { plan: GateSnapshot }) {
  const show = (value: number | null, format: (v: number) => string) => (value === null ? NO_VALUE : format(value));
  const pi = (value: number | null) => show(value, (v) => v.toFixed(2));
  const counting = spentCounted ? ' counting money spent' : '';
  const rows = [
    [`ECV${counting}`, show(plan.ecv, formatCurrencyShort), show(now.ecv, formatCurrencyShort), percentChange(plan.ecv, now.ecv)],
    [`PI${counting}`, pi(plan.pi), pi(now.pi), percentChange(plan.pi, now.pi)],
    [PS_PRISM_LABEL, show(plan.ps, (v) => formatPs(v * 100)), show(now.ps, (v) => formatPs(v * 100)), pointChange(plan.ps, now.ps, 100, 0)],
    ['PRISM score', show(plan.prismScore, (v) => v.toFixed(1)), show(now.prismScore, (v) => v.toFixed(1)), pointChange(plan.prismScore, now.prismScore, 1, 1)],
    ...(spentCounted
      ? [
          ['ECV without money spent', NO_VALUE, show(fromToday.ecv, formatCurrencyShort), NO_VALUE],
          ['PI without money spent', NO_VALUE, pi(fromToday.pi), NO_VALUE],
        ]
      : []),
  ];
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="align-bottom text-xs text-muted-foreground">
            <th scope="col" className="w-full pb-1 text-left font-medium">Metric</th>
            {[`Gate ${plan.gateNumber} plan`, 'Now', 'Change'].map((head) => (
              <th key={head} scope="col" className="pb-1 pl-3 text-right font-medium">{head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([metric, ...cells]) => (
            <tr key={metric} className="align-top">
              <th scope="row" className="py-0.5 text-left font-medium">{metric}</th>
              {cells.map((cell, i) => (
                <td key={i} className="whitespace-nowrap py-0.5 pl-3 text-right">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {(plan.ps !== null || now.ps !== null) && <p className="text-xs italic text-muted-foreground">{PS_DISCLAIMER}</p>}
    </div>
  );
}

/** Project page: the plan agreed at the last Go against now, what a gate meeting would read, and the request. */
export function GateMonitorPanel({ project }: { project: PrismProject }) {
  const reading = useGateMonitor(project);
  const requested = project.gateReviewRequestedAt !== undefined;
  // An AI-adoption project's plan holds no ECV, PI or Ps to compare.
  const plan = reading && isProductProject(project) ? reading.plan : null;
  if (!reading || (!plan && reading.agenda.length === 0 && !requested)) return null;

  const { signals, agenda } = reading;
  return (
    <Card className="@container">
      <CardHeader className="flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Gate Monitor</CardTitle>
        {(signals.length > 0 || requested) && <RequestGateReview project={project} />}
      </CardHeader>
      <CardContent className="grid gap-x-8 gap-y-4 @xl:grid-cols-2">
        {plan && <PlanTable {...reading} plan={plan.snapshot} />}
        {agenda.length > 0 && <SignalList items={agenda} label="Signals" />}
      </CardContent>
    </Card>
  );
}
