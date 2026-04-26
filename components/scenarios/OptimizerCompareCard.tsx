'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { AlertCircle, ArrowRight, Calculator, Info, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CitationLink } from '@/components/shared/CitationLink';
import { optimizePortfolio } from '@/lib/scenario-engine';
import { formatCurrencyShort } from '@/lib/format-utils';
import type { PrismProject } from '@/types/prism-project';
import type { MilpResult, OptimizationConstraint, ScenarioAlgorithm } from '@/lib/optimizer-types';

interface Props {
  /** Active (non-killed, non-completed) projects to optimize across. */
  projects: PrismProject[];
}

interface RunState {
  algorithm: ScenarioAlgorithm;
  greedy: { selectedIds: string[]; totalEcv: number; totalCost: number };
  milp?: MilpResult;
  scenarioMean?: { p10: MilpResult; p50: MilpResult; p90: MilpResult };
  loading: boolean;
  error?: string;
}

const COOPER_FRAMING = (
  <>
    Greedy-by-PI is the practitioner standard
    <CitationLink
      label="Cooper RTM 2025"
      citations={[
        {
          source: 'Cooper, R.G. (2025). "Predicting New-Product Success." RTM 68(4)',
          note: 'PI-ranked greedy is Cooper\'s recommended portfolio method.',
        },
      ]}
    />
    . MILP exposes the optimality gap and unlocks multi-constraint cases — bucket bounds, mutex,
    prerequisites — that greedy-by-PI cannot express. MILP does not supersede greedy; it extends
    where greedy is silent.
  </>
);

export function OptimizerCompareCard({ projects }: Props) {
  const [budget, setBudget] = useState<string>('');
  const [algorithm, setAlgorithm] = useState<ScenarioAlgorithm>('greedy');
  const [runState, setRunState] = useState<RunState | null>(null);

  const totalAvailable = useMemo(
    () => projects.reduce((sum, p) => sum + (p.financials.resourcesRemaining ?? 0), 0),
    [projects],
  );

  const parsedBudget = budget === '' ? null : Number(budget);
  const budgetValid = parsedBudget !== null && Number.isFinite(parsedBudget) && parsedBudget > 0;

  const handleRun = async () => {
    if (!budgetValid) return;
    setRunState({
      algorithm,
      greedy: { selectedIds: [], totalEcv: 0, totalCost: 0 },
      loading: true,
    });
    try {
      // Always compute greedy as the comparison baseline.
      const greedyIds = optimizePortfolio(projects, parsedBudget!);
      const greedySelected = projects.filter((p) => greedyIds.includes(p.id));
      const greedyEcv = greedySelected.reduce((s, p) => s + p.financials.ecv, 0);
      const greedyCost = greedySelected.reduce((s, p) => s + p.financials.resourcesRemaining, 0);

      const constraints: OptimizationConstraint[] = [
        { version: 1, type: 'budget', max: parsedBudget! },
      ];

      let milp: MilpResult | undefined;
      let scenarioMean: { p10: MilpResult; p50: MilpResult; p90: MilpResult } | undefined;

      if (algorithm === 'milp') {
        const mod = await import('@/lib/optimizer-milp');
        milp = mod.optimizePortfolioMilp(projects, constraints);
      } else if (algorithm === 'milp-scenario-mean') {
        const mod = await import('@/lib/optimizer-milp');
        scenarioMean = mod.optimizePortfolioMilpScenarioMean(projects, constraints);
        milp = scenarioMean.p50;
      }

      setRunState({
        algorithm,
        greedy: {
          selectedIds: greedyIds,
          totalEcv: greedyEcv,
          totalCost: greedyCost,
        },
        milp,
        scenarioMean,
        loading: false,
      });
    } catch (err) {
      setRunState({
        algorithm,
        greedy: { selectedIds: [], totalEcv: 0, totalCost: 0 },
        loading: false,
        error: err instanceof Error ? err.message : 'Optimizer failed',
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Calculator aria-hidden className="h-4 w-4" />
          Cooper-extending Optimizer
        </CardTitle>
        <p className="text-xs text-muted-foreground">{COOPER_FRAMING}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="optimizer-budget" className="text-xs">Budget</Label>
            <Input
              id="optimizer-budget"
              type="number"
              min={0}
              step={1}
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder={`e.g. ${Math.floor(totalAvailable / 2)}`}
              className="h-9 w-40 text-sm"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="optimizer-algorithm" className="text-xs">Algorithm</Label>
            <Select value={algorithm} onValueChange={(v) => setAlgorithm(v as ScenarioAlgorithm)}>
              <SelectTrigger id="optimizer-algorithm" className="h-9 w-56 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="greedy">Greedy by PI (Cooper baseline)</SelectItem>
                <SelectItem value="milp">MILP (exact optimum)</SelectItem>
                <SelectItem value="milp-scenario-mean">MILP — Scenario Mean (P10 / P50 / P90)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button
            onClick={handleRun}
            disabled={!budgetValid || runState?.loading}
            size="sm"
            className="h-9 gap-1.5"
          >
            {runState?.loading ? (
              <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowRight aria-hidden className="h-3.5 w-3.5" />
            )}
            Run
          </Button>
        </div>

        {projects.length === 0 && (
          <EmptyState message="No active projects to optimize. Add a project with a positive ECV first." />
        )}

        {runState && !runState.loading && !runState.error && runState.milp && (
          <CompareGrid
            algorithm={runState.algorithm}
            greedy={runState.greedy}
            milp={runState.milp}
            scenarioMean={runState.scenarioMean}
            projects={projects}
          />
        )}

        {runState && !runState.loading && runState.algorithm === 'greedy' && !runState.milp && (
          <CompareGrid
            algorithm="greedy"
            greedy={runState.greedy}
            milp={undefined}
            projects={projects}
          />
        )}

        {runState?.error && (
          <div role="alert" className="rounded-md border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
            <AlertCircle aria-hidden className="mr-1 inline h-3.5 w-3.5" />
            Optimizer failed: {runState.error}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-dashed bg-muted/30 p-4 text-sm text-muted-foreground">
      <Info aria-hidden className="mt-0.5 h-4 w-4 flex-shrink-0" />
      <span>{message}</span>
    </div>
  );
}

interface CompareGridProps {
  algorithm: ScenarioAlgorithm;
  greedy: { selectedIds: string[]; totalEcv: number; totalCost: number };
  milp: MilpResult | undefined;
  scenarioMean?: { p10: MilpResult; p50: MilpResult; p90: MilpResult };
  projects: PrismProject[];
}

function CompareGrid({ algorithm, greedy, milp, scenarioMean, projects }: CompareGridProps) {
  if (milp?.status === 'no-projects') {
    return <EmptyState message="No projects are currently fundable (all are killed, completed, or have invalid financials)." />;
  }
  if (milp?.status === 'infeasible') {
    return (
      <div role="alert" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
        <AlertCircle aria-hidden className="mr-1 inline h-3.5 w-3.5" />
        No feasible portfolio at this budget — every project&apos;s cost exceeds it.
        {milp.bindingConstraint?.type === 'budget' && (
          <span> Try a budget ≥ ${formatCurrencyShort(milp.bindingConstraint.max)}.</span>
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
              LP-relaxation upper bound: +{formatCurrencyShort(milp.diagnostics.gapVsLpRelaxation)} above MILP integer optimum
              (the LP gap — informational; tells you how far the binary restriction costs vs continuous fractional funding).
            </p>
          )}
        </div>
      )}

      {milp && milpEcvDelta === 0 && (
        <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
          Greedy already found the optimum here. Cooper&apos;s heuristic is at its best on this portfolio.
        </div>
      )}

      {scenarioMean && (
        <div className="rounded-md border bg-muted/30 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Scenario-mean MILP (uses Monte Carlo P10 / P50 / P90 per-project ECV when available)
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            <Badge variant="outline" className="justify-start">P10: {formatCurrencyShort(scenarioMean.p10.totalEcv)}</Badge>
            <Badge variant="outline" className="justify-start">P50: {formatCurrencyShort(scenarioMean.p50.totalEcv)}</Badge>
            <Badge variant="outline" className="justify-start">P90: {formatCurrencyShort(scenarioMean.p90.totalEcv)}</Badge>
          </div>
        </div>
      )}

      {milp && (
        <p className="text-[11px] text-muted-foreground">
          Selected: {milp.selectedProjectIds.map((id) => projects.find((p) => p.id === id)?.name ?? id).join(', ') || '(none)'}.
          Runtime: {milp.diagnostics.runtimeMs.toFixed(1)}ms.
        </p>
      )}
    </div>
  );
}

function ResultCard({ label, ecv, cost, count, tone }: { label: string; ecv: number; cost: number; count: number; tone: 'slate' | 'emerald' }) {
  const border = tone === 'emerald' ? 'border-l-emerald-500' : 'border-l-slate-400';
  return (
    <div className={`rounded-md border border-l-4 bg-card p-3 ${border}`}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{formatCurrencyShort(ecv)}</p>
      <p className="text-xs text-muted-foreground">
        {count} project{count === 1 ? '' : 's'} · cost {formatCurrencyShort(cost)}
      </p>
    </div>
  );
}
