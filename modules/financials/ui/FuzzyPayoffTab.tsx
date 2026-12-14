'use client';

import { useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { AlertTriangle, Save, Trash2 } from 'lucide-react';
import { useStore } from '@/composition/store';
import { calculateFuzzyPayoff } from '@/modules/financials/model/fuzzy-payoff';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Label } from '@/shared/ui/label';
import { Badge } from '@/shared/ui/badge';
import { FuzzyTriangleChart } from '@/shared/components/FuzzyTriangleChart';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { formatCurrency, formatPercent } from '@/shared/lib/format-utils';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type NpvField = number | string;

/** A range around the ECV in whole dollars, ordered for a negative ECV too; empty with no ECV. */
function suggestedNpvs(ecv: number | null): [NpvField, NpvField, NpvField] {
  if (!ecv) return ['', '', ''];
  const [half, double] = [Math.round(ecv * 0.5), Math.round(ecv * 2)];
  return [Math.min(half, double), Math.round(ecv), Math.max(half, double)];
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

  // Prefer the stored scenarios, else suggest a range around the ECV.
  const ecv = project?.financials.ecv ?? null;
  const stored = project?.financials.fuzzyPayoff;
  const [suggestedPessimistic, suggestedMostLikely, suggestedOptimistic] = suggestedNpvs(ecv);

  // A field holds its text until it reads as a number, so "-" and "12." survive typing.
  const [pessimisticInput, setPessimistic] = useState<NpvField>(stored ? stored.npvPessimistic : suggestedPessimistic);
  const [mostLikelyInput, setMostLikely] = useState<NpvField>(stored ? stored.npvMostLikely : suggestedMostLikely);
  const [optimisticInput, setOptimistic] = useState<NpvField>(stored ? stored.npvOptimistic : suggestedOptimistic);

  const npvs =
    typeof pessimisticInput === 'number' && typeof mostLikelyInput === 'number' && typeof optimisticInput === 'number'
      ? { npvPessimistic: pessimisticInput, npvMostLikely: mostLikelyInput, npvOptimistic: optimisticInput }
      : null;
  const isInvalid =
    npvs !== null &&
    (npvs.npvOptimistic <= npvs.npvPessimistic ||
      npvs.npvMostLikely < npvs.npvPessimistic ||
      npvs.npvMostLikely > npvs.npvOptimistic);
  const result = npvs && !isInvalid ? calculateFuzzyPayoff(npvs) : null;

  const handleSave = () => {
    if (!npvs || isInvalid) return;
    updateFuzzyPayoff(projectId, npvs);
  };

  const handleClear = () => {
    clearFuzzyPayoff(projectId);
    setPessimistic(suggestedPessimistic);
    setMostLikely(suggestedMostLikely);
    setOptimistic(suggestedOptimistic);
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
          {ecv !== null && ecv !== 0 && !stored && (
            <p className="text-xs text-muted-foreground">
              Pre-populated from ECV ({formatCurrency(ecv)}). Adjust as needed.
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="fpom-pess-tab">Pessimistic NPV ($)</Label>
              <MoneyInput
                id="fpom-pess-tab"
                value={pessimisticInput}
                onChange={setPessimistic}
                aria-invalid={isInvalid || undefined}
                aria-describedby={isInvalid ? 'fpom-range-error-tab' : undefined}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fpom-ml-tab">Most-Likely NPV ($)</Label>
              <MoneyInput
                id="fpom-ml-tab"
                value={mostLikelyInput}
                onChange={setMostLikely}
                aria-invalid={isInvalid || undefined}
                aria-describedby={isInvalid ? 'fpom-range-error-tab' : undefined}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fpom-opt-tab">Optimistic NPV ($)</Label>
              <MoneyInput
                id="fpom-opt-tab"
                value={optimisticInput}
                onChange={setOptimistic}
                aria-invalid={isInvalid || undefined}
                aria-describedby={isInvalid ? 'fpom-range-error-tab' : undefined}
                className="tabular-nums"
              />
            </div>
          </div>
          {isInvalid && (
            <p id="fpom-range-error-tab" role="alert" className="text-sm text-destructive">
              Pessimistic must be below optimistic, with most likely between them.
            </p>
          )}
          <div className="flex gap-2 pt-1">
            <Button onClick={handleSave} disabled={!npvs || isInvalid} size="sm">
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
      {result && npvs && (
        <Card>
          <CardHeader>
            <SectionHeader title="Triangular Distribution" className="mb-0" />
          </CardHeader>
          <CardContent>
            <FuzzyTriangleChart
              pessimistic={npvs.npvPessimistic}
              mostLikely={npvs.npvMostLikely}
              optimistic={npvs.npvOptimistic}
              share={result.positiveAreaFraction}
            />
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
                <div className="text-2xl font-bold">{formatCurrency(result.rov)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">Success Factor</div>
                <div className="text-xl font-semibold">
                  {formatPercent(result.positiveAreaFraction * 100)}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">Possibilistic Mean</div>
                <div className="text-xl font-semibold">{formatCurrency(result.possibilisticMean)}</div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">&alpha; (downside spread)</div>
                <div className="text-lg font-semibold">{formatCurrency(result.alpha)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-xs text-muted-foreground mb-1">&beta; (upside spread)</div>
                <div className="text-lg font-semibold">{formatCurrency(result.beta)}</div>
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
