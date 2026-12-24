'use client';

import { useCallback, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { BarChart2, Save, Trash2 } from 'lucide-react';
import { useStore } from '@/composition/store';
import { currentMonteCarlo, runMonteCarloEcv } from '@/modules/financials/model/monte-carlo';
import type { DistributionConfig, MonteCarloConfig, MonteCarloResult } from '@/modules/financials/model/monte-carlo-schema';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import { DistributionConfigForm } from './DistributionConfigForm';
import { NoEcvForAiAdoption, TooEarlyForEcv } from './EcvDashboard';
import { ecvGate, isProductProject } from '@/modules/projects/model';
import { MonteCarloHistogram } from './MonteCarloHistogram';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { formatCurrency, formatPercent } from '@/shared/lib/format-utils';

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

function defaultDist(pointEstimate: number): DistributionConfig {
  const pe = clamp01(pointEstimate);
  return {
    type: 'triangular',
    min: round4(clamp01(pe - 0.15)),
    mode: pe,
    max: round4(clamp01(pe + 0.15)),
  };
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface MonteCarloTabProps {
  projectId: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MonteCarloTab({ projectId }: MonteCarloTabProps) {
  const { project, updateMonteCarlo, clearMonteCarlo } = useStore(
    useShallow((state) => {
      const p = state.prismProjects.find((proj) => proj.id === projectId);
      return {
        project: p,
        updateMonteCarlo: state.updateMonteCarlo,
        clearMonteCarlo: state.clearMonteCarlo,
      };
    }),
  );

  const financials = project?.financials;
  const gateNumber = project ? ecvGate(project) : 3;
  const savedMC = financials && currentMonteCarlo(financials, gateNumber);

  // Point estimates from financials (0.7 while there is no project to read)
  const pcPE = clamp01(financials?.probabilityCommercialSuccess ?? 0.7);
  const pdPE = clamp01(financials?.probabilityDevelopmentSuccess ?? 0.7);
  const pvPE = clamp01(financials?.probabilityValidationSuccess ?? 0.7);
  const pfPE = clamp01(financials?.probabilityFeasibilitySuccess ?? 0.7);

  const [pcDist, setPcDist] = useState<DistributionConfig>(
    savedMC ? savedMC.config.pcDistribution : defaultDist(pcPE),
  );
  const [pdDist, setPdDist] = useState<DistributionConfig>(
    savedMC ? savedMC.config.pdDistribution : defaultDist(pdPE),
  );
  const [pvDist, setPvDist] = useState<DistributionConfig>(
    savedMC ? savedMC.config.pvDistribution : defaultDist(pvPE),
  );
  const [pfDist, setPfDist] = useState<DistributionConfig>(
    savedMC?.config.pfDistribution ?? defaultDist(pfPE),
  );

  // A run keeps the inputs that made it, so Save stores those, not inputs changed since.
  const [run, setRun] = useState<{ config: MonteCarloConfig; result: MonteCarloResult } | null>(null);
  const result = run?.result ?? null;

  // 10,000 runs take about 25 ms, so they run in the click and the result renders once (U-32).
  const handleRun = useCallback(() => {
    if (!financials) return;
    const config: MonteCarloConfig = {
      iterations: 10_000,
      pcDistribution: pcDist,
      pdDistribution: pdDist,
      pvDistribution: pvDist,
      ...(gateNumber === 2 ? { pfDistribution: pfDist } : {}),
    };
    setRun({ config, result: runMonteCarloEcv(gateNumber, financials, config) });
  }, [financials, gateNumber, pcDist, pdDist, pvDist, pfDist]);

  const handleSave = () => {
    if (!run) return;
    const { config, result } = run;
    updateMonteCarlo(projectId, {
      config,
      gateNumber,
      ...(financials?.ecv == null ? {} : { ecv: financials.ecv }),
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
    setPcDist(defaultDist(pcPE));
    setPdDist(defaultDist(pdPE));
    setPvDist(defaultDist(pvPE));
    setPfDist(defaultDist(pfPE));
  };

  // Gate 1 and AI adoption have no ECV, so there is nothing to simulate: never $0 results.
  if (project && !isProductProject(project)) return <NoEcvForAiAdoption />;
  if (gateNumber === 1) return <TooEarlyForEcv />;

  return (
    <div className="space-y-6">
      {/* Distribution config */}
      <Card>
        <CardHeader>
          <SectionHeader title="Probability Distributions" className="mb-0" />
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <DistributionConfigForm
              label="Pc — Commercial Success"
              pointEstimate={pcPE}
              value={pcDist}
              onChange={setPcDist}
            />
            <DistributionConfigForm
              label="Pd — Development Success"
              pointEstimate={pdPE}
              value={pdDist}
              onChange={setPdDist}
            />
            <DistributionConfigForm
              label="Pv — Validation Success"
              pointEstimate={pvPE}
              value={pvDist}
              onChange={setPvDist}
            />
            {gateNumber === 2 && (
              <DistributionConfigForm
                label="Pf — Feasibility Success (Gate 2)"
                pointEstimate={pfPE}
                value={pfDist}
                onChange={setPfDist}
              />
            )}
          </div>
          <div className="flex gap-2 pt-1">
            <Button onClick={handleRun} disabled={!financials} size="sm">
              <BarChart2 className="h-4 w-4 mr-1.5" aria-hidden="true" />
              Run 10,000 Simulations
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {result && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <SectionHeader title="ECV Distribution" className="mb-0" />
            </CardHeader>
            <CardContent>
              <MonteCarloHistogram result={result} />
            </CardContent>
          </Card>

          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">P10 (downside)</div>
                <div className="text-lg font-semibold tabular-nums">{formatCurrency(result.p10)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">P50 (median)</div>
                <div className="text-lg font-bold tabular-nums">{formatCurrency(result.p50)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">P90 (upside)</div>
                <div className="text-lg font-semibold tabular-nums">{formatCurrency(result.p90)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">Mean ECV</div>
                <div className="text-lg font-semibold tabular-nums">{formatCurrency(result.mean)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">Std Dev</div>
                <div className="text-lg font-semibold tabular-nums">{formatCurrency(result.stdDev)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">P(ECV &gt; 0)</div>
                <div className="text-lg font-semibold tabular-nums">{formatPercent(result.probabilityPositive * 100)}</div>
              </CardContent>
            </Card>
          </div>

          {/* Interpretation */}
          <p className="text-sm text-muted-foreground">
            There is a 90% chance the ECV exceeds{' '}
            <span className="font-medium text-foreground">{formatCurrency(result.p10)}</span>.
          </p>

          {/* Save / Clear */}
          <div className="flex gap-2">
            <Button size="sm" onClick={handleSave}>
              <Save className="h-4 w-4 mr-1.5" />
              Save Results
            </Button>
            <Button variant="outline" size="sm" onClick={handleClear}>
              <Trash2 className="h-4 w-4 mr-1.5" />
              Clear
            </Button>
          </div>

          {savedMC && (
            <Badge variant="outline" className="text-xs text-muted-foreground">
              Saved {new Date(savedMC.computedAt).toLocaleDateString()}
            </Badge>
          )}
        </div>
      )}

      {/* Restore saved summary if no live result yet */}
      {!result && savedMC && (
        <Card>
          <CardHeader>
            <SectionHeader title="Last Saved Results" className="mb-0" />
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <div className="text-xs text-muted-foreground">P10</div>
                <div className="text-base font-semibold tabular-nums">{formatCurrency(savedMC.p10)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">P50</div>
                <div className="text-base font-bold tabular-nums">{formatCurrency(savedMC.p50)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">P90</div>
                <div className="text-base font-semibold tabular-nums">{formatCurrency(savedMC.p90)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Mean</div>
                <div className="text-base font-semibold tabular-nums">{formatCurrency(savedMC.mean)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">P(ECV &gt; 0)</div>
                <div className="text-base font-semibold tabular-nums">{formatPercent(savedMC.probabilityPositive * 100)}</div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Run a new simulation above to update.
            </p>
            <Button variant="outline" size="sm" onClick={handleClear}>
              <Trash2 className="h-4 w-4 mr-1.5" />
              Clear Saved Results
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
