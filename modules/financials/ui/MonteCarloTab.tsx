'use client';

import { useCallback, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { BarChart2, Save, Trash2 } from 'lucide-react';
import { useStore } from '@/composition/store';
import { currentMonteCarlo, runMonteCarloEcv } from '@/modules/financials/model/monte-carlo';
import type { DistributionConfig, MonteCarloConfig, MonteCarloResult } from '@/modules/financials/model/monte-carlo-schema';
import { chanceOfGain, ecvOutcomes, type ProjectFinancials } from '@/modules/financials/model';
import { ecvGate, noEcvReason, type PrismProject } from '@/modules/projects/model';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { DistributionConfigForm } from './DistributionConfigForm';
import { NoEcv } from './EcvDashboard';
import { RunResults, SavedResults, StaleRun } from './MonteCarloResults';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

/** To 4 decimals: 0.7 - 0.15 is 0.5499999999999999 in floating point (B-26). */
function round4(n: number) {
  return Math.round(n * 1e4) / 1e4;
}

/** The estimates a run can draw, each with the last gate whose ECV formula still counts it. */
const PROBABILITIES = [
  { key: 'pc', field: 'probabilityCommercialSuccess', label: 'Pc — Commercial Success', lastGate: 5 },
  { key: 'pd', field: 'probabilityDevelopmentSuccess', label: 'Pd — Development Success', lastGate: 3 },
  { key: 'pv', field: 'probabilityValidationSuccess', label: 'Pv — Validation Success', lastGate: 4 },
  { key: 'pf', field: 'probabilityFeasibilitySuccess', label: 'Pf — Feasibility Success (Gate 2)', lastGate: 2 },
] as const;

type Ranges = Record<(typeof PROBABILITIES)[number]['key'] | 's', DistributionConfig>;

/** A probability's starting range: 15 points either side of the estimate. */
function probabilityRange(estimate: number): DistributionConfig {
  const pe = clamp01(estimate);
  return { type: 'triangular', min: round4(clamp01(pe - 0.15)), mode: pe, max: round4(clamp01(pe + 0.15)) };
}

/** The payoff's starting range: 20% either side of the PV, in whole dollars, in order for a negative PV too. */
function payoffRange(pv: number): DistributionConfig {
  const [a, b] = [Math.round(pv * 0.8), Math.round(pv * 1.2)];
  return { type: 'triangular', min: Math.min(a, b), mode: Math.round(pv), max: Math.max(a, b) };
}

function startingRanges(financials: ProjectFinancials): Ranges {
  return {
    pc: probabilityRange(financials.probabilityCommercialSuccess),
    pd: probabilityRange(financials.probabilityDevelopmentSuccess),
    pv: probabilityRange(financials.probabilityValidationSuccess),
    pf: probabilityRange(financials.probabilityFeasibilitySuccess),
    s: payoffRange(financials.pv),
  };
}

/** The ranges a saved run drew from; one saved before the payoff had a range held it fixed. */
function savedRanges({ pcDistribution, pdDistribution, pvDistribution, pfDistribution, saleValueDistribution }: MonteCarloConfig, financials: ProjectFinancials): Ranges {
  const payoff = Math.round(financials.pv);
  return {
    pc: pcDistribution,
    pd: pdDistribution,
    pv: pvDistribution,
    pf: pfDistribution ?? probabilityRange(financials.probabilityFeasibilitySuccess),
    s: saleValueDistribution ?? { type: 'triangular', min: payoff, mode: payoff, max: payoff },
  };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export interface MonteCarloTabProps {
  projectId: string;
}

/** How sure the ECV is, given a range for each estimate. Without an ECV there is nothing to simulate. */
export function MonteCarloTab({ projectId }: MonteCarloTabProps) {
  const project = useStore((state) => state.prismProjects.find((candidate) => candidate.id === projectId));
  if (!project) return null;
  const reason = noEcvReason(project);
  return reason === null ? <MonteCarloRuns project={project} /> : <NoEcv reason={reason} />;
}

function MonteCarloRuns({ project }: { project: PrismProject }) {
  const { updateMonteCarlo, clearMonteCarlo } = useStore(
    useShallow((state) => ({ updateMonteCarlo: state.updateMonteCarlo, clearMonteCarlo: state.clearMonteCarlo })),
  );
  const { id: projectId, financials } = project;
  const gateNumber = ecvGate(project);
  const saved = currentMonteCarlo(financials, gateNumber);
  const stale = saved === undefined ? financials.monteCarlo : undefined;
  const outcomes = ecvOutcomes(financials, gateNumber);
  const gain = outcomes && chanceOfGain(outcomes);

  const [ranges, setRanges] = useState<Ranges>(() => (saved ? savedRanges(saved.config, financials) : startingRanges(financials)));
  // A run keeps the inputs that made it, so Save stores those, not inputs changed since.
  const [run, setRun] = useState<{ config: MonteCarloConfig; result: MonteCarloResult } | null>(null);

  // 10,000 runs take about 25 ms, so they run in the click and the result renders once (U-32).
  const handleRun = useCallback(() => {
    const config: MonteCarloConfig = {
      iterations: 10_000,
      pcDistribution: ranges.pc,
      pdDistribution: ranges.pd,
      pvDistribution: ranges.pv,
      saleValueDistribution: ranges.s,
      ...(gateNumber === 2 ? { pfDistribution: ranges.pf } : {}),
    };
    setRun({ config, result: runMonteCarloEcv(gateNumber, financials, config) });
  }, [financials, gateNumber, ranges]);

  const handleSave = () => {
    if (!run) return;
    const { config, result } = run;
    updateMonteCarlo(projectId, {
      config,
      gateNumber,
      ...(financials.ecv === null ? {} : { ecv: financials.ecv }),
      p10: result.p10,
      p50: result.p50,
      p90: result.p90,
      mean: result.mean,
      probabilityPositive: result.probabilityPositive,
      computedAt: result.computedAt,
    });
  };

  const handleClear = () => {
    clearMonteCarlo(projectId);
    setRun(null);
    setRanges(startingRanges(financials));
  };

  return (
    <div className="flex flex-col gap-6">
      {stale && !run && <StaleRun savedAt={stale.computedAt} onRunAgain={handleRun} onClear={handleClear} />}

      <Card>
        <CardHeader>
          <SectionHeader title="How Sure Are the Estimates?" className="mb-0" />
        </CardHeader>
        <CardContent className="flex flex-col items-start gap-4">
          <div className="grid w-full gap-3 lg:grid-cols-2">
            <DistributionConfigForm
              label="S — Payoff"
              unit="dollars"
              pointEstimate={Math.round(financials.pv)}
              value={ranges.s}
              onChange={(s) => setRanges((current) => ({ ...current, s }))}
            />
            {PROBABILITIES.filter(({ lastGate }) => gateNumber <= lastGate).map(({ key, field, label }) => (
              <DistributionConfigForm
                key={key}
                label={label}
                unit="percent"
                pointEstimate={clamp01(financials[field])}
                value={ranges[key]}
                onChange={(range) => setRanges((current) => ({ ...current, [key]: range }))}
              />
            ))}
          </div>
          <Button type="button" onClick={handleRun} size="sm">
            <BarChart2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Run 10,000 Simulations
          </Button>
        </CardContent>
      </Card>

      {run && (
        <>
          <RunResults result={run.result} chanceOfGain={gain} />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" onClick={handleSave}>
              <Save className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Save Results
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleClear}>
              <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Clear
            </Button>
            {saved && (
              <Badge variant="outline" className="text-xs text-muted-foreground">
                Saved {new Date(saved.computedAt).toLocaleDateString()}
              </Badge>
            )}
          </div>
        </>
      )}
      {!run && saved && <SavedResults saved={saved} chanceOfGain={gain} onClear={handleClear} />}
    </div>
  );
}
