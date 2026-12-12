'use client';

import { useCallback, useEffect, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { BarChart2, Save, Trash2 } from 'lucide-react';
import { useStore } from '@/composition/store';
import { runMonteCarloEcv } from '@/modules/financials/model/monte-carlo';
import type { DistributionConfig, MonteCarloConfig, MonteCarloResult } from '@/modules/financials/model/monte-carlo-schema';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import { DistributionConfigForm } from './DistributionConfigForm';
import { TooEarlyForEcv } from './EcvDashboard';

type Histogram = typeof import('./MonteCarloHistogram').MonteCarloHistogram;
import { SectionHeader } from '@/shared/components/SectionHeader';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const fmtUSD = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function defaultDist(pointEstimate: number): DistributionConfig {
  const pe = clamp01(pointEstimate);
  return {
    type: 'triangular',
    min: clamp01(pe - 0.15),
    mode: pe,
    max: clamp01(pe + 0.15),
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
  const gateNumber = project?.gateNumber ?? 3;
  const storedMC = financials?.monteCarlo;
  // A summary counts only at the gate it was run at (G-09), as the optimizer's `ecvAt` reads it;
  // elsewhere neither its results nor its inputs show.
  const savedMC = storedMC !== undefined && (storedMC.gateNumber ?? gateNumber) === gateNumber ? storedMC : undefined;

  // Point estimates from financials (fall back to 0.7 if zero)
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

  // The histogram (Recharts) loads with this tab, not with the financials page, which opens on
  // the ECV tab; by the time a run is clicked it is here, so a run renders once (U-32).
  const [Histogram, setHistogram] = useState<Histogram | null>(null);
  useEffect(() => {
    let live = true;
    void import('./MonteCarloHistogram').then((mod) => {
      if (live) setHistogram(() => mod.MonteCarloHistogram);
    });
    return () => {
      live = false;
    };
  }, []);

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

  // Gate 1 has no ECV, so there is nothing to simulate: never $0 results.
  if (gateNumber === 1) return <TooEarlyForEcv />;

  return (
    <div className="space-y-6">
      {/* Distribution config */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Probability Distributions</CardTitle>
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
              {Histogram ? <Histogram result={result} /> : <div className="h-[220px] animate-pulse rounded-md bg-muted/50" />}
            </CardContent>
          </Card>

          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">P10 (downside)</div>
                <div className="text-lg font-semibold tabular-nums">{fmtUSD(result.p10)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">P50 (median)</div>
                <div className="text-lg font-bold tabular-nums">{fmtUSD(result.p50)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">P90 (upside)</div>
                <div className="text-lg font-semibold tabular-nums">{fmtUSD(result.p90)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">Mean ECV</div>
                <div className="text-lg font-semibold tabular-nums">{fmtUSD(result.mean)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">Std Dev</div>
                <div className="text-lg font-semibold tabular-nums">{fmtUSD(result.stdDev)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">P(ECV &gt; 0)</div>
                <div className="text-lg font-semibold tabular-nums">{pct(result.probabilityPositive)}</div>
              </CardContent>
            </Card>
          </div>

          {/* Interpretation */}
          <p className="text-sm text-muted-foreground">
            There is a 90% chance the ECV exceeds{' '}
            <span className="font-medium text-foreground">{fmtUSD(result.p10)}</span>.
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
            <CardTitle className="text-base">Last Saved Results</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <div className="text-xs text-muted-foreground">P10</div>
                <div className="text-base font-semibold tabular-nums">{fmtUSD(savedMC.p10)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">P50</div>
                <div className="text-base font-bold tabular-nums">{fmtUSD(savedMC.p50)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">P90</div>
                <div className="text-base font-semibold tabular-nums">{fmtUSD(savedMC.p90)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Mean</div>
                <div className="text-base font-semibold tabular-nums">{fmtUSD(savedMC.mean)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">P(ECV &gt; 0)</div>
                <div className="text-base font-semibold tabular-nums">{pct(savedMC.probabilityPositive)}</div>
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
