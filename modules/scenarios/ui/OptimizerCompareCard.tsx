'use client';

import { useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Info, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { CitationLink } from '@/shared/components/CitationLink';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { calculateScenarioResult, optimizePortfolio } from '@/modules/scenarios/model/scenario-engine';
import { formatCurrency, formatCurrencyShort } from '@/shared/lib/format-utils';
import type { PrismProject } from '@/modules/projects/model';
import type { MilpResult, OptimizationConstraint, ScenarioAlgorithm } from '@/modules/scenarios/model/optimizer-types';

interface Props {
  /** Active (non-killed, non-completed) projects to optimize across. */
  projects: PrismProject[];
}

interface GreedyTotals {
  selectedIds: string[];
  totalEcv: number;
  totalCost: number;
}

interface ScenarioMean {
  p10: MilpResult;
  p50: MilpResult;
  p90: MilpResult;
}

type RunState =
  | { kind: 'loading'; algorithm: ScenarioAlgorithm }
  | { kind: 'error'; algorithm: ScenarioAlgorithm; message: string }
  | {
      kind: 'done';
      algorithm: ScenarioAlgorithm;
      greedy: GreedyTotals;
      milp?: MilpResult | undefined;
      scenarioMean?: ScenarioMean | undefined;
    };

const ALGORITHM_LABELS: Record<ScenarioAlgorithm, string> = {
  greedy: 'Greedy by PI (Cooper baseline)',
  milp: 'MILP (exact optimum)',
  'milp-scenario-mean': 'MILP — Scenario Mean (P10 / P50 / P90)',
};

const GREEDY_CITATION = [
  {
    source: 'Cooper, R.G. (2025). "Predicting New-Product Success." RTM 68(4)',
    note: 'PI-ranked greedy is Cooper\'s recommended portfolio method.',
  },
];

export function OptimizerCompareCard({ projects }: Props) {
  const [budget, setBudget] = useState<string>('');
  // Run pressed without a budget it can use: the error shows even on an empty box.
  const [runTried, setRunTried] = useState(false);
  const budgetRef = useRef<HTMLInputElement>(null);
  const [algorithm, setAlgorithm] = useState<ScenarioAlgorithm>('greedy');
  const [runState, setRunState] = useState<RunState | null>(null);

  const totalAvailable = useMemo(
    () => projects.reduce((sum, p) => sum + p.financials.resourcesRemaining, 0),
    [projects],
  );

  const projectsById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  // The smallest budget that funds anything: the cheapest project the optimizers can value (A-11).
  const cheapestFundable = useMemo(() => {
    const costs = projects.flatMap((p) =>
      p.financials.ecv !== null && Number.isFinite(p.financials.ecv) && p.financials.resourcesRemaining > 0
        ? [p.financials.resourcesRemaining]
        : [],
    );
    return costs.length > 0 ? Math.min(...costs) : null;
  }, [projects]);

  const parsedBudget = budget === '' ? null : Number(budget);
  const budgetValid = parsedBudget !== null && Number.isFinite(parsedBudget) && parsedBudget > 0;
  // A typed budget Run cannot use says why (A-20), and so does Run pressed with none.
  const budgetError = (budget !== '' || runTried) && !budgetValid;
  const loading = runState?.kind === 'loading';

  const handleRun = async () => {
    if (!budgetValid || parsedBudget === null) {
      setRunTried(true);
      budgetRef.current?.focus();
      return;
    }
    if (loading) return;
    setRunState({ kind: 'loading', algorithm });
    try {
      const constraints: OptimizationConstraint[] = [
        { version: 1, type: 'budget', max: parsedBudget },
      ];

      const greedyIds = optimizePortfolio(projects, parsedBudget);
      const greedyAgg = calculateScenarioResult(projects, greedyIds);
      const greedy: GreedyTotals = {
        selectedIds: greedyIds,
        totalEcv: greedyAgg.totalEcv,
        totalCost: greedyAgg.totalResources,
      };

      let milp: MilpResult | undefined;
      let scenarioMean: ScenarioMean | undefined;

      if (algorithm === 'milp' || algorithm === 'milp-scenario-mean') {
        const mod = await import('@/modules/scenarios/model/optimizer-milp');
        // Yield a frame so React commits the loading spinner before YALPS blocks.
        await new Promise((r) => setTimeout(r, 0));
        if (algorithm === 'milp') {
          milp = mod.optimizePortfolioMilp(projects, constraints);
        } else {
          scenarioMean = mod.optimizePortfolioMilpScenarioMean(projects, constraints);
          milp = scenarioMean.p50;
        }
      }

      setRunState({ kind: 'done', algorithm, greedy, milp, scenarioMean });
    } catch (err) {
      setRunState({
        kind: 'error',
        algorithm,
        message: err instanceof Error ? err.message : 'Optimizer failed',
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <SectionHeader title="Cooper-extending Optimizer" className="mb-0" />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="optimizer-budget" className="text-xs">Budget ($)</Label>
            <MoneyInput
              id="optimizer-budget"
              ref={budgetRef}
              value={budget}
              onChange={(value) => setBudget(String(value))}
              placeholder={`e.g. ${Math.floor(totalAvailable / 2)}`}
              className="h-9 w-40 text-sm"
              aria-invalid={budgetError}
              aria-describedby={budgetError ? 'optimizer-budget-error' : undefined}
            />
          </div>
          <div className="space-y-1">
            <div className="flex items-center">
              <Label htmlFor="optimizer-algorithm" className="text-xs">Algorithm</Label>
              <CitationLink label="Cooper RTM 2025" citations={GREEDY_CITATION} />
            </div>
            <Select value={algorithm} onValueChange={(v) => setAlgorithm(v as ScenarioAlgorithm)}>
              <SelectTrigger id="optimizer-algorithm" className="relative z-10 h-9 w-56 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ALGORITHM_LABELS) as ScenarioAlgorithm[]).map((a) => (
                  <SelectItem key={a} value={a}>{ALGORITHM_LABELS[a]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {/* Busy, not disabled, while it runs: a disabled button drops the focus it holds (A-14). */}
          <Button
            onClick={handleRun}
            aria-disabled={loading || undefined}
            size="sm"
            className="h-9 gap-1.5 aria-disabled:opacity-50"
          >
            {loading ? (
              <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowRight aria-hidden className="h-3.5 w-3.5" />
            )}
            Run
          </Button>
        </div>
        {budgetError && (
          <p id="optimizer-budget-error" className="text-xs text-destructive">
            Enter a budget above $0.
          </p>
        )}

        {projects.length === 0 && (
          <EmptyState message="No active projects to optimize. Add a project with a positive ECV first." />
        )}

        {runState?.kind === 'done' && (
          <CompareGrid
            algorithm={runState.algorithm}
            greedy={runState.greedy}
            milp={runState.milp}
            scenarioMean={runState.scenarioMean}
            projectsById={projectsById}
            cheapestFundable={cheapestFundable}
          />
        )}

        {runState?.kind === 'error' && (
          <div role="alert" className="rounded-md border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
            <AlertCircle aria-hidden className="mr-1 inline h-3.5 w-3.5" />
            Optimizer failed: {runState.message}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-dashed bg-muted/30 p-4 text-sm text-muted-foreground">
      <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

interface CompareGridProps {
  algorithm: ScenarioAlgorithm;
  greedy: GreedyTotals;
  milp: MilpResult | undefined;
  scenarioMean?: ScenarioMean | undefined;
  projectsById: Map<string, PrismProject>;
  cheapestFundable: number | null;
}

function CompareGrid({ algorithm, greedy, milp, scenarioMean, projectsById, cheapestFundable }: CompareGridProps) {
  if (milp?.status === 'no-projects') {
    return <EmptyState message="No projects are currently fundable (all are killed, completed, or have invalid financials)." />;
  }
  if (milp?.status === 'infeasible') {
    return (
      <div role="alert" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
        <AlertCircle aria-hidden className="mr-1 inline h-3.5 w-3.5" />
        No feasible portfolio at this budget — every project&apos;s cost exceeds it.
        {milp.bindingConstraint?.type === 'budget' && cheapestFundable !== null && (
          <span> Try a budget of at least {formatCurrency(cheapestFundable)}.</span>
        )}
      </div>
    );
  }
  if (milp?.status === 'timeout') {
    return (
      <div role="alert" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
        <AlertCircle aria-hidden className="mr-1 inline h-3.5 w-3.5" />
        Optimizer timed out. Showing best feasible solution found so far.
      </div>
    );
  }

  const milpEcvDelta = milp ? milp.totalEcv - greedy.totalEcv : 0;
  const milpDeltaPercent = greedy.totalEcv > 0 ? (milpEcvDelta / greedy.totalEcv) * 100 : 0;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <ResultCard
          label="Greedy by PI"
          ecv={greedy.totalEcv}
          cost={greedy.totalCost}
          count={greedy.selectedIds.length}
          tone="slate"
        />
        {milp && (
          <ResultCard
            label={algorithm === 'milp-scenario-mean' ? 'MILP (P50 baseline)' : 'MILP optimum'}
            ecv={milp.totalEcv}
            cost={milp.totalCost}
            count={milp.selectedProjectIds.length}
            tone="emerald"
          />
        )}
      </div>

      {milp && milpEcvDelta > 0 && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm dark:border-emerald-800 dark:bg-emerald-950/30">
          <p className="font-medium text-emerald-900 dark:text-emerald-200">
            MILP unlocks +{formatCurrencyShort(milpEcvDelta)} ECV (+{milpDeltaPercent.toFixed(1)}%) over the Cooper-recommended greedy baseline.
          </p>
          {milp.diagnostics.gapVsLpRelaxation !== null && milp.diagnostics.gapVsLpRelaxation > 0 && (
            <p className="mt-1 text-xs text-emerald-800/80 dark:text-emerald-300/70">
              LP-relaxation upper bound: +{formatCurrencyShort(milp.diagnostics.gapVsLpRelaxation)} above the MILP optimum.
            </p>
          )}
        </div>
      )}

      {milp && milpEcvDelta === 0 && (
        <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
          Greedy already found the optimum here.
        </div>
      )}

      {/* With no Monte Carlo run behind any ECV, P10 and P90 repeat P50: no spread to show (A-30). */}
      {scenarioMean && hasSpread(scenarioMean) && (
        <div className="rounded-md border bg-muted/30 p-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Scenario-mean MILP ECV</p>
          <div className="grid gap-2 sm:grid-cols-3">
            <Badge variant="outline" className="justify-start">P10: {formatCurrencyShort(scenarioMean.p10.totalEcv)}</Badge>
            <Badge variant="outline" className="justify-start">P50: {formatCurrencyShort(scenarioMean.p50.totalEcv)}</Badge>
            <Badge variant="outline" className="justify-start">P90: {formatCurrencyShort(scenarioMean.p90.totalEcv)}</Badge>
          </div>
        </div>
      )}
      {scenarioMean && !hasSpread(scenarioMean) && (
        <p className="text-xs text-muted-foreground">P10 and P90 equal P50: no project has a Monte Carlo run at its gate.</p>
      )}

      {milp && (
        <p className="text-xs text-muted-foreground">
          Selected: {milp.selectedProjectIds.map((id) => projectsById.get(id)?.name ?? id).join(', ') || '(none)'}.
          Runtime: {milp.diagnostics.runtimeMs.toFixed(1)}ms.
        </p>
      )}
    </div>
  );
}

/** Whether the P10 and P90 portfolios differ from the P50 one in ECV. */
function hasSpread({ p10, p50, p90 }: ScenarioMean): boolean {
  return p10.totalEcv !== p50.totalEcv || p90.totalEcv !== p50.totalEcv;
}

function ResultCard({ label, ecv, cost, count, tone }: { label: string; ecv: number; cost: number; count: number; tone: 'slate' | 'emerald' }) {
  const border = tone === 'emerald' ? 'border-l-emerald-500' : 'border-l-slate-400';
  return (
    <div className={`rounded-md border border-l-4 bg-card p-3 ${border}`}>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{formatCurrencyShort(ecv)}</p>
      <p className="text-xs text-muted-foreground">
        {count} project{count === 1 ? '' : 's'} · cost {formatCurrencyShort(cost)}
      </p>
    </div>
  );
}
