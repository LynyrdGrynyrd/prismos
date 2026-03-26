'use client';

import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { AlertTriangle, Save, Trash2 } from 'lucide-react';
import { useStore } from '@/store';
import { calculateFuzzyPayoff } from '@/lib/fuzzy-payoff';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const fmtUSD = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const fmtInput = (n: number) => n.toLocaleString('en-US');
const parseInput = (v: string) => parseFloat(v.replace(/[^-\d.]/g, '')) || 0;

const fmtCompact = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 }).format(n);

// ---------------------------------------------------------------------------
// Triangle SVG (reused pattern from FuzzyPayoffCalculator)
// ---------------------------------------------------------------------------

interface TriangleVizProps {
  pessimistic: number;
  mostLikely: number;
  optimistic: number;
}

function TriangleViz({ pessimistic, mostLikely, optimistic }: TriangleVizProps) {
  const W = 300;
  const H = 100;
  const PAD = 20;
  const range = optimistic - pessimistic || 1;

  const toX = (v: number) => PAD + ((v - pessimistic) / range) * (W - 2 * PAD);
  const zeroX = toX(0);
  const peakX = toX(mostLikely);

  const leftX = PAD;
  const rightX = W - PAD;
  const apexY = 10;
  const baseY = H - 10;

  const clippedZeroX = Math.max(leftX, Math.min(rightX, zeroX));

  const positivePoints: [number, number][] = [];
  if (clippedZeroX < rightX) {
    if (clippedZeroX <= leftX) {
      positivePoints.push([leftX, baseY], [peakX, apexY], [rightX, baseY]);
    } else if (clippedZeroX <= peakX) {
      const t = (clippedZeroX - leftX) / (peakX - leftX);
      const yCross = baseY - t * (baseY - apexY);
      positivePoints.push([clippedZeroX, yCross], [peakX, apexY], [rightX, baseY], [clippedZeroX, baseY]);
    } else {
      const t = (clippedZeroX - peakX) / (rightX - peakX);
      const yCross = apexY + t * (baseY - apexY);
      positivePoints.push([clippedZeroX, yCross], [rightX, baseY], [clippedZeroX, baseY]);
    }
  }

  const negativePoints: [number, number][] = [];
  if (clippedZeroX > leftX) {
    if (clippedZeroX >= rightX) {
      negativePoints.push([leftX, baseY], [peakX, apexY], [rightX, baseY]);
    } else if (clippedZeroX <= peakX) {
      const t = (clippedZeroX - leftX) / (peakX - leftX);
      const yCross = baseY - t * (baseY - apexY);
      negativePoints.push([leftX, baseY], [clippedZeroX, yCross], [clippedZeroX, baseY]);
    } else {
      const t = (clippedZeroX - peakX) / (rightX - peakX);
      const yCross = apexY + t * (baseY - apexY);
      negativePoints.push([leftX, baseY], [peakX, apexY], [clippedZeroX, yCross], [clippedZeroX, baseY]);
    }
  }

  const toPolyStr = (pts: [number, number][]) => pts.map(([x, y]) => `${x},${y}`).join(' ');

  return (
    <svg viewBox={`-20 -10 ${W + 40} ${H + 24}`} className="w-full max-w-lg mx-auto" aria-hidden="true">
      {negativePoints.length > 0 && (
        <polygon points={toPolyStr(negativePoints)} fill="#ef4444" fillOpacity={0.35} />
      )}
      {positivePoints.length > 0 && (
        <polygon points={toPolyStr(positivePoints)} fill="#1e3a5f" fillOpacity={0.5} />
      )}
      <polygon
        points={`${leftX},${baseY} ${peakX},${apexY} ${rightX},${baseY}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        className="text-foreground/60"
      />
      {clippedZeroX > leftX && clippedZeroX < rightX && (
        <line
          x1={clippedZeroX} y1={apexY - 4}
          x2={clippedZeroX} y2={baseY + 2}
          stroke="currentColor"
          strokeDasharray="3 2"
          strokeWidth={1}
          className="text-foreground/40"
        />
      )}
      <text x={leftX} y={baseY + 14} fontSize={9} textAnchor="middle" className="fill-muted-foreground">{fmtCompact(pessimistic)}</text>
      <text x={peakX} y={apexY - 4} fontSize={9} textAnchor="middle" className="fill-muted-foreground">{fmtCompact(mostLikely)}</text>
      <text x={rightX} y={baseY + 14} fontSize={9} textAnchor="middle" className="fill-muted-foreground">{fmtCompact(optimistic)}</text>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface FuzzyPayoffTabProps {
  projectId: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function FuzzyPayoffTab({ projectId }: FuzzyPayoffTabProps) {
  const { project, updateFuzzyPayoff, clearFuzzyPayoff } = useStore(
    useShallow((state) => {
      const p = state.prismProjects.find((proj) => proj.id === projectId);
      return {
        project: p,
        updateFuzzyPayoff: state.updateFuzzyPayoff,
        clearFuzzyPayoff: state.clearFuzzyPayoff,
      };
    }),
  );

  // Derive initial values: prefer stored fuzzyPayoff, then suggest from ECV
  const ecv = project?.financials?.ecv ?? 0;
  const stored = project?.financials?.fuzzyPayoff;

  const [pessimistic, setPessimistic] = useState<number>(
    stored ? stored.npvPessimistic : ecv * 0.5,
  );
  const [mostLikely, setMostLikely] = useState<number>(
    stored ? stored.npvMostLikely : ecv,
  );
  const [optimistic, setOptimistic] = useState<number>(
    stored ? stored.npvOptimistic : ecv * 2.0,
  );

  const isInvalid =
    optimistic <= pessimistic || mostLikely < pessimistic || mostLikely > optimistic;

  const result = useMemo(() => {
    if (isInvalid) return null;
    return calculateFuzzyPayoff({
      npvPessimistic: pessimistic,
      npvMostLikely: mostLikely,
      npvOptimistic: optimistic,
    });
  }, [pessimistic, mostLikely, optimistic, isInvalid]);

  const handleSave = () => {
    if (isInvalid) return;
    updateFuzzyPayoff(projectId, {
      npvPessimistic: pessimistic,
      npvMostLikely: mostLikely,
      npvOptimistic: optimistic,
    });
  };

  const handleClear = () => {
    clearFuzzyPayoff(projectId);
    setPessimistic(ecv * 0.5);
    setMostLikely(ecv);
    setOptimistic(ecv * 2.0);
  };

  const highUncertainty = result && result.positiveAreaFraction < 0.5;

  return (
    <div className="space-y-6">
      {/* Input form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">NPV Scenario Inputs</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {ecv !== 0 && !stored && (
            <p className="text-xs text-muted-foreground">
              Pre-populated from ECV ({fmtUSD(ecv)}). Adjust as needed.
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="fpom-pess-tab">Pessimistic NPV ($)</Label>
              <Input
                id="fpom-pess-tab"
                type="text"
                inputMode="numeric"
                value={fmtInput(pessimistic)}
                onChange={(e) => setPessimistic(parseInput(e.target.value))}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fpom-ml-tab">Most-Likely NPV ($)</Label>
              <Input
                id="fpom-ml-tab"
                type="text"
                inputMode="numeric"
                value={fmtInput(mostLikely)}
                onChange={(e) => setMostLikely(parseInput(e.target.value))}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fpom-opt-tab">Optimistic NPV ($)</Label>
              <Input
                id="fpom-opt-tab"
                type="text"
                inputMode="numeric"
                value={fmtInput(optimistic)}
                onChange={(e) => setOptimistic(parseInput(e.target.value))}
                className="tabular-nums"
              />
            </div>
          </div>
          {isInvalid && (
            <p className="text-sm text-destructive">
              Pessimistic must be &le; most-likely &le; optimistic.
            </p>
          )}
          <div className="flex gap-2 pt-1">
            <Button onClick={handleSave} disabled={isInvalid} size="sm">
              <Save className="h-4 w-4 mr-1.5" />
              Save
            </Button>
            <Button variant="outline" size="sm" onClick={handleClear}>
              <Trash2 className="h-4 w-4 mr-1.5" />
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Triangle visualization */}
      {!isInvalid && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Triangular Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex justify-center py-2">
              <TriangleViz
                pessimistic={pessimistic}
                mostLikely={mostLikely}
                optimistic={optimistic}
              />
            </div>
            <div className="flex gap-4 justify-center text-xs text-muted-foreground mt-2">
              <span className="flex items-center gap-1">
                <span className="inline-block w-3 h-3 rounded-sm bg-[#ef4444] opacity-60" aria-hidden="true" />
                Negative area
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-3 h-3 rounded-sm bg-[#1e3a5f] opacity-70" aria-hidden="true" />
                Positive area
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results */}
      {result && (
        <div className="space-y-4">
          {highUncertainty && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 px-3 py-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <span className="text-sm text-amber-800 dark:text-amber-300">
                High uncertainty — more than half of possible outcomes are negative
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="col-span-2 sm:col-span-2 bg-navy-800/5 dark:bg-slate-800/40">
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">Real Option Value (ROV)</div>
                <div className="text-2xl font-bold">{fmtUSD(result.rov)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">Success Factor</div>
                <div className="text-xl font-semibold">
                  {pct(result.positiveAreaFraction)}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">Possibilistic Mean</div>
                <div className="text-xl font-semibold">{fmtUSD(result.possibilisticMean)}</div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">&alpha; (downside spread)</div>
                <div className="text-lg font-semibold">{fmtUSD(result.alpha)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">&beta; (upside spread)</div>
                <div className="text-lg font-semibold">{fmtUSD(result.beta)}</div>
              </CardContent>
            </Card>
          </div>

          <p className="text-xs text-muted-foreground">
            This is a possibilistic measure of favorable outcomes, not a classical probability.
          </p>

          {stored && (
            <Badge variant="outline" className="text-xs text-muted-foreground">
              Saved {new Date(stored.computedAt).toLocaleDateString()}
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}
