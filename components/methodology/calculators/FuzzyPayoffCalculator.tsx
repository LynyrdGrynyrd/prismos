'use client';

import { useMemo, useState } from 'react';
import { calculateFuzzyPayoff } from '@/lib/fuzzy-payoff';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Copy, Check } from 'lucide-react';

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 }).format(n);

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

/** Format a number with commas for display in inputs */
const fmtInput = (n: number) => n.toLocaleString('en-US');
/** Parse a comma-formatted string back to number */
const parseInput = (v: string) => parseFloat(v.replace(/[^-\d.]/g, '')) || 0;

const CASE_LABELS: Record<string, string> = {
  'all-positive': 'All-Positive — full upside captured',
  'all-negative': 'All-Negative — no option value',
  'straddle-a-positive': 'Straddle (most-likely > 0) — partial upside',
  'straddle-a-negative': 'Straddle (most-likely ≤ 0) — right-tail upside only',
};

interface TriangleProps {
  pessimistic: number;
  mostLikely: number;
  optimistic: number;
}

function TriangleViz({ pessimistic, mostLikely, optimistic }: TriangleProps) {
  const W = 300;
  const H = 100;
  const PAD = 20;
  const range = optimistic - pessimistic || 1;

  const toX = (v: number) => PAD + ((v - pessimistic) / range) * (W - 2 * PAD);
  const zeroX = toX(0);
  const peakX = toX(mostLikely);

  // Triangle points
  const leftX = PAD;
  const rightX = W - PAD;
  const apexY = 10;
  const baseY = H - 10;

  // Clip zero line to [leftX, rightX]
  const clippedZeroX = Math.max(leftX, Math.min(rightX, zeroX));

  // Positive area polygon: intersection of triangle with x > zeroX
  const positivePoints: [number, number][] = [];
  if (clippedZeroX < rightX) {
    if (clippedZeroX <= leftX) {
      // Entire triangle is positive
      positivePoints.push([leftX, baseY], [peakX, apexY], [rightX, baseY]);
    } else if (clippedZeroX <= peakX) {
      // Zero crosses left slope
      const t = (clippedZeroX - leftX) / (peakX - leftX);
      const yCross = baseY - t * (baseY - apexY);
      positivePoints.push([clippedZeroX, yCross], [peakX, apexY], [rightX, baseY], [clippedZeroX, baseY]);
    } else {
      // Zero crosses right slope
      const t = (clippedZeroX - peakX) / (rightX - peakX);
      const yCross = apexY + t * (baseY - apexY);
      positivePoints.push([clippedZeroX, yCross], [rightX, baseY], [clippedZeroX, baseY]);
    }
  }

  // Negative area polygon: intersection of triangle with x <= zeroX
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
      {/* Triangle outline */}
      <polygon points={`${leftX},${baseY} ${peakX},${apexY} ${rightX},${baseY}`} fill="none" stroke="currentColor" strokeWidth={1.5} className="text-foreground/60" />
      {/* Zero line */}
      {clippedZeroX > leftX && clippedZeroX < rightX && (
        <line x1={clippedZeroX} y1={apexY - 4} x2={clippedZeroX} y2={baseY + 2} stroke="currentColor" strokeDasharray="3 2" strokeWidth={1} className="text-foreground/40" />
      )}
      {/* Labels */}
      <text x={leftX} y={baseY + 14} fontSize={9} textAnchor="middle" className="fill-muted-foreground">{fmt(pessimistic)}</text>
      <text x={peakX} y={apexY - 4} fontSize={9} textAnchor="middle" className="fill-muted-foreground">{fmt(mostLikely)}</text>
      <text x={rightX} y={baseY + 14} fontSize={9} textAnchor="middle" className="fill-muted-foreground">{fmt(optimistic)}</text>
    </svg>
  );
}

export function FuzzyPayoffCalculator() {
  const [pessimistic, setPessimistic] = useState(-2_000_000);
  const [mostLikely, setMostLikely] = useState(5_000_000);
  const [optimistic, setOptimistic] = useState(15_000_000);
  const [copied, setCopied] = useState(false);

  const result = useMemo(() => {
    if (optimistic <= pessimistic || mostLikely < pessimistic || mostLikely > optimistic) return null;
    return calculateFuzzyPayoff({ npvPessimistic: pessimistic, npvMostLikely: mostLikely, npvOptimistic: optimistic });
  }, [pessimistic, mostLikely, optimistic]);

  const handleCopy = () => {
    if (!result) return;
    const text = [
      `Pessimistic NPV: ${fmt(pessimistic)}`,
      `Most-Likely NPV: ${fmt(mostLikely)}`,
      `Optimistic NPV: ${fmt(optimistic)}`,
      `ROV: ${fmt(result.rov)}`,
      `Success Factor: ${pct(result.positiveAreaFraction)}`,
      `Possibilistic Mean: ${fmt(result.possibilisticMean)}`,
      `Case: ${CASE_LABELS[result.case] ?? result.case}`,
    ].join('\n');
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const isInvalid = optimistic <= pessimistic || mostLikely < pessimistic || mostLikely > optimistic;

  return (
    <div className="space-y-6">
      {/* Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="fpom-pess">Pessimistic NPV ($)</Label>
          <Input
            id="fpom-pess"
            type="text"
            inputMode="numeric"
            value={fmtInput(pessimistic)}
            onChange={(e) => setPessimistic(parseInput(e.target.value))}
            className="tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="fpom-ml">Most-Likely NPV ($)</Label>
          <Input
            id="fpom-ml"
            type="text"
            inputMode="numeric"
            value={fmtInput(mostLikely)}
            onChange={(e) => setMostLikely(parseInput(e.target.value))}
            className="tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="fpom-opt">Optimistic NPV ($)</Label>
          <Input
            id="fpom-opt"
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
          Pessimistic ≤ most-likely ≤ optimistic required.
        </p>
      )}

      {/* Triangle visualization */}
      {!isInvalid && (
        <div className="flex justify-center py-2">
          <TriangleViz pessimistic={pessimistic} mostLikely={mostLikely} optimistic={optimistic} />
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg border bg-navy-800/5 dark:bg-slate-800/40 p-3 col-span-2 sm:col-span-2">
              <div className="text-xs text-muted-foreground mb-1">Real Option Value (ROV)</div>
              <div className="text-2xl font-bold text-navy-800 dark:text-slate-100">{fmt(result.rov)}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="text-xs text-muted-foreground mb-1">Success Factor P(A⁺)</div>
              <div className="text-xl font-semibold">{pct(result.positiveAreaFraction)}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="text-xs text-muted-foreground mb-1">Possibilistic Mean</div>
              <div className="text-xl font-semibold">{fmt(result.possibilisticMean)}</div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium">Case:</span> {CASE_LABELS[result.case] ?? result.case}
            </p>
            <Button variant="outline" size="sm" onClick={handleCopy} className="shrink-0">
              {copied ? <Check className="h-3.5 w-3.5 mr-1" /> : <Copy className="h-3.5 w-3.5 mr-1" />}
              {copied ? 'Copied' : 'Copy Values'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
