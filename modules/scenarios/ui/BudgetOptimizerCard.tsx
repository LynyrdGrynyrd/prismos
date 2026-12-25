'use client';

import { useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Loader2, Undo2 } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Button } from '@/shared/ui/button';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { CitationLink } from '@/shared/components/CitationLink';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { FieldError } from '@/shared/components/FieldError';
import { formatCurrencyShort } from '@/shared/lib/format-utils';
import {
  calculateScenarioResult,
  isFundable,
  leftOutReason,
  optimizePortfolio,
} from '@/modules/scenarios/model/scenario-engine';
import type { PrismProject } from '@/modules/projects/model';

type Method = 'pi' | 'exact';

const METHOD_LABELS: Record<Method, string> = {
  pi: 'Rank by PI (Cooper)',
  exact: 'Highest total ECV (exact)',
};

const METHOD_CITATION = [
  {
    source: 'Cooper & Sommer (2023) "Dynamic Portfolio Management for New Product Development" RTM 66(3)',
    note: 'Rank by PI and fund from the top until the resources run out',
  },
  {
    source: 'Lorie & Savage (1955) "Three Problems in Rationing Capital" Journal of Business 28(4)',
    note: 'Why ranking can miss the best set when a project is funded whole or not at all',
  },
];

interface Funding {
  budget: number;
  /** The selection this run set; the result shows for as long as it is the one on the page. */
  funded: string[];
  /** The selection it replaced, for Undo. */
  before: string[];
  /** With the exact method: how much more ECV its set holds than ranking by PI funds. */
  gain: number | null;
  /** The projects' versions it was worked out from (`versionsOf`): once one moves, the answer goes. */
  madeFrom: string;
}

type Run =
  | { kind: 'running' }
  | { kind: 'failed'; message: string }
  | { kind: 'nothing'; message: string; madeFrom: string }
  | ({ kind: 'funded' } & Funding);

interface BudgetOptimizerCardProps {
  /** The open projects, the ones a budget can fund. */
  projects: PrismProject[];
  includedIds: string[];
  /** The budget as typed; the page holds it, since the scenario's cost is read against it. */
  budget: string;
  onBudgetChange: (budget: string) => void;
  onSelect: (ids: string[]) => void;
}

/** A budget as a number above $0, or null. */
export function parseBudget(budget: string): number | null {
  const amount = budget.trim() === '' ? NaN : Number(budget);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

const versionsOf = (projects: PrismProject[]) => projects.map(({ id, updatedAt }) => `${id} ${updatedAt}`).join();

/** Why no project can be funded at `budget`, or null when one can. */
function nothingToFund(projects: PrismProject[], budget: number): string | null {
  if (projects.length === 0) return 'No open projects to fund.';
  const costs = projects.filter(isFundable).map((p) => p.financials.resourcesRemaining);
  if (costs.length === 0) return 'Nothing to fund at any budget.';
  const cheapest = Math.min(...costs);
  return cheapest > budget
    ? `Nothing fits ${formatCurrencyShort(budget)}: the cheapest project worth funding costs ${formatCurrencyShort(cheapest)}.`
    : null;
}

export function BudgetOptimizerCard({ projects, includedIds, budget, onBudgetChange, onSelect }: BudgetOptimizerCardProps) {
  const [method, setMethod] = useState<Method>('pi');
  // Run pressed without a budget it can use: the error shows even on an empty box.
  const [runTried, setRunTried] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const budgetRef = useRef<HTMLInputElement>(null);
  const runRef = useRef<HTMLButtonElement>(null);

  const amount = parseBudget(budget);
  const budgetError = (budget !== '' || runTried) && amount === null;
  const running = run?.kind === 'running';

  async function handleRun() {
    if (amount === null) {
      setRunTried(true);
      budgetRef.current?.focus();
      return;
    }
    if (running) return;
    const madeFrom = versionsOf(projects);
    const nothing = nothingToFund(projects, amount);
    if (nothing !== null) {
      setRun({ kind: 'nothing', message: nothing, madeFrom });
      return;
    }
    const byPi = optimizePortfolio(projects, amount);
    // A second run in a row keeps the first one's starting point: Undo goes back to the user's own selection.
    const before = run?.kind === 'funded' && run.funded === includedIds ? run.before : includedIds;
    const fund = (funded: string[], gain: number | null) => {
      onSelect(funded);
      setRun({ kind: 'funded', budget: amount, funded, before, gain, madeFrom });
    };
    if (method === 'pi') {
      fund(byPi, null);
      return;
    }
    setRun({ kind: 'running' });
    try {
      const { optimizePortfolioExact } = await import('@/modules/scenarios/model/optimizer-milp');
      // Yield a frame so the spinner paints before the solver blocks.
      await new Promise((resolve) => setTimeout(resolve, 0));
      const exact = optimizePortfolioExact(projects, amount);
      if (exact === null) {
        setRun({ kind: 'failed', message: 'No exact answer found for these projects. The selection has not changed.' });
        return;
      }
      const worth = (ids: string[]) => calculateScenarioResult(projects, ids).totalEcv;
      fund(exact, worth(exact) - worth(byPi));
    } catch (error) {
      setRun({ kind: 'failed', message: `The optimizer failed: ${error instanceof Error ? error.message : 'unknown error'}` });
    }
  }

  function handleUndo({ before }: Funding) {
    onSelect(before);
    setRun(null);
    // Undo goes with the result: the focus moves to Run, which stays.
    runRef.current?.focus();
  }

  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader>
        <SectionHeader title="Fit a Budget" className="mb-0" />
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
              <Label htmlFor="optimizer-budget" className="text-xs">Budget ($)</Label>
              <MoneyInput
                id="optimizer-budget"
                ref={budgetRef}
                value={budget}
                onChange={(value) => onBudgetChange(String(value))}
                onKeyDown={(event) => event.key === 'Enter' && void handleRun()}
                className="h-9 w-40 text-sm"
                aria-invalid={budgetError}
                aria-describedby={budgetError ? 'optimizer-budget-error' : undefined}
              />
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center">
                <Label htmlFor="optimizer-method" className="text-xs">Method</Label>
                <CitationLink citations={METHOD_CITATION} />
              </div>
              <Select value={method} onValueChange={(value) => setMethod(value as Method)}>
                <SelectTrigger id="optimizer-method" className="relative z-10 h-9 w-60 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(METHOD_LABELS) as Method[]).map((m) => (
                    <SelectItem key={m} value={m}>{METHOD_LABELS[m]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {/* Busy, not disabled, while it runs: a disabled button drops the focus it holds. */}
            <Button
              ref={runRef}
              onClick={() => void handleRun()}
              aria-disabled={running || undefined}
              size="sm"
              className="h-9 gap-1.5 aria-disabled:opacity-50"
            >
              {running ? (
                <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ArrowRight aria-hidden className="h-3.5 w-3.5" />
              )}
              Run
            </Button>
          </div>
          {budgetError && <FieldError id="optimizer-budget-error">Enter a budget above $0.</FieldError>}
        </div>

        {/* Always on the page, so a screen reader hears each result as it lands. */}
        <div role="status">
          {(run?.kind === 'failed' || (run?.kind === 'nothing' && run.madeFrom === versionsOf(projects))) && (
            <div className="mt-4 flex flex-col gap-2 rounded-md border border-warning/40 bg-warning/5 p-3 text-sm">
              <p className="flex items-start gap-1.5">
                <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                {run.message}
              </p>
              {run.kind === 'nothing' && <LeftOut projects={projects} funded={[]} />}
            </div>
          )}
          {run?.kind === 'funded' && run.funded === includedIds && run.madeFrom === versionsOf(projects) && (
            <div className="mt-4 flex flex-col gap-2 rounded-md border p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{fundedText(projects, run)}</p>
                <Button variant="outline" size="sm" onClick={() => handleUndo(run)}>
                  <Undo2 aria-hidden className="mr-1 h-3.5 w-3.5" />
                  Undo
                </Button>
              </div>
              <LeftOut projects={projects} funded={run.funded} />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** "Funds 5 of 9 projects for $4.7M of the $5.0M budget.", and what the exact method gained on ranking by PI. */
function fundedText(projects: PrismProject[], { funded, budget, gain }: Funding): string {
  const cost = calculateScenarioResult(projects, funded).totalResources;
  const text = `Funds ${funded.length} of ${projects.length} ${projects.length === 1 ? 'project' : 'projects'} for ${formatCurrencyShort(cost)} of the ${formatCurrencyShort(budget)} budget.`;
  if (gain === null) return text;
  return `${text} ${gain > 0 ? `${formatCurrencyShort(gain)} more ECV than ranking by PI.` : 'Ranking by PI reaches the same ECV.'}`;
}

/** Every project the run did not fund, by name, under the reason: the ones only the budget left out come first. */
function LeftOut({ projects, funded }: { projects: PrismProject[]; funded: readonly string[] }) {
  const left = projects.filter((p) => !funded.includes(p.id)).toSorted((a, b) => Number(isFundable(b)) - Number(isFundable(a)));
  const names = new Map<string, string[]>();
  for (const project of left) {
    const reason = leftOutReason(project);
    names.set(reason, [...(names.get(reason) ?? []), project.name]);
  }
  if (names.size === 0) return null;
  return (
    <dl className="flex flex-col gap-1">
      {Array.from(names, ([reason, named]) => (
        <div key={reason} className="flex flex-wrap gap-x-1.5">
          <dt className="text-muted-foreground">{reason}:</dt>
          <dd>{named.join(', ')}</dd>
        </div>
      ))}
    </dl>
  );
}
