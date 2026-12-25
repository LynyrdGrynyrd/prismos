'use client';

import { memo, useState } from 'react';
import { ChevronDown, ChevronRight, BookOpen } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Button } from '@/shared/ui/button';
import type { ProjectFinancials } from '@/modules/financials/model/project-financials';
import { GATE_2_PAYOFF_NOTE, GATE_ECV_FORMULA, PS_PC_PT_LABEL, derivedSuccess, ecvInputs } from '@/modules/financials/model';
import { NO_VALUE, formatCurrency, formatPercent } from '@/shared/lib/format-utils';

// ---------------------------------------------------------------------------
// Formula definitions by gate
// ---------------------------------------------------------------------------

interface GateFormula {
  gate: number;
  label: string;
  formula: string;
  description: string;
}

const GATE_FORMULAS: GateFormula[] = [
  {
    gate: 5,
    label: 'Gate 5',
    formula: GATE_ECV_FORMULA[5],
    description: 'Pre-launch: only commercialization cost remains.',
  },
  {
    gate: 4,
    label: 'Gate 4',
    formula: GATE_ECV_FORMULA[4],
    description: 'Post-development: testing/validation still ahead.',
  },
  {
    gate: 3,
    label: 'Gate 3',
    formula: GATE_ECV_FORMULA[3],
    description: 'Development, validation and launch remain. Ps = Pc × Pt, Pt = Pd × Pv.',
  },
  {
    gate: 2,
    label: 'Gate 2',
    formula: GATE_ECV_FORMULA[2],
    description: 'Feasibility, development, validation and launch remain.',
  },
  {
    gate: 1,
    label: 'Gate 1',
    formula: NO_VALUE,
    description: 'Too early for ECV. Use PRISM scorecard only.',
  },
];

/** Gate 1 has no ECV formula; a gate outside 1-5 shows it too. */
const TOO_EARLY_FORMULA = GATE_FORMULAS.find((f) => f.gate === 1)!;

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface EcvFormulaReferenceProps {
  gateNumber: number;
  financials: ProjectFinancials;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Expandable panel showing the active gate-specific ECV formula with plugged-in values.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
 */
export const EcvFormulaReference = memo(function EcvFormulaReference({
  gateNumber,
  financials,
}: EcvFormulaReferenceProps) {
  const [expanded, setExpanded] = useState(false);

  const activeFormula = GATE_FORMULAS.find((f) => f.gate === gateNumber) ?? TOO_EARLY_FORMULA;

  // The very numbers the ECV was computed from: each cost is what is still ahead of it.
  const { s, pc, pd, pv, pf, c, v, d, f } = ecvInputs(financials, gateNumber);
  const { pt, ps } = derivedSuccess(pc, pd, pv);
  const { riskReturnRatio } = financials;

  return (
    <Card>
      <CardHeader className="pb-3">
        <Button
          variant="ghost"
          className="flex h-auto w-full items-center justify-between whitespace-normal p-0 text-left hover:bg-transparent"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          aria-controls="ecv-formula-panel"
        >
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            ECV Formula Reference
          </CardTitle>
          {expanded ? (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>
      </CardHeader>

      {expanded ? (
        <CardContent id="ecv-formula-panel" className="space-y-4 pt-0">
          {/* Active formula highlight */}
          <div className="rounded-lg border-2 border-warning/40 bg-warning/10 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-warning">
              Active: {activeFormula.label}
            </p>
            <p className="mt-1 font-mono text-sm font-semibold">
              {activeFormula.formula}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {activeFormula.description}
            </p>
          </div>

          {/* Current values: none without an ECV, when a payoff of $0 would only be a missing one. */}
          {financials.ecv !== null ? (
            <div className="rounded-lg border bg-muted/50 p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Current Values
              </p>
              <div className="grid gap-2 text-xs sm:grid-cols-2">
                <span><strong>S</strong> (payoff, the PV at launch) = {formatCurrency(s)}</span>
                <span><strong>Pc</strong> (commercial) = {formatPercent(pc * 100)}</span>
                <span><strong>Pd</strong> (development) = {formatPercent(pd * 100)}</span>
                <span><strong>Pv</strong> (validation) = {formatPercent(pv * 100)}</span>
                <span><strong>Pf</strong> (feasibility) = {formatPercent(pf * 100)}</span>
                <span><strong>Pt</strong> = Pd x Pv = {formatPercent(pt * 100)}</span>
                <span><strong>{PS_PC_PT_LABEL}</strong> = {formatPercent(ps * 100)}</span>
                <span><strong>F</strong> (feasibility, still ahead) = {formatCurrency(f)}</span>
                <span><strong>D</strong> (development, still ahead) = {formatCurrency(d)}</span>
                <span><strong>V</strong> (testing, still ahead) = {formatCurrency(v)}</span>
                <span><strong>C</strong> (launch, still ahead) = {formatCurrency(c)}</span>
              </div>
              {riskReturnRatio !== undefined && (
                <p className="mt-3 border-t pt-3 text-xs">
                  <strong>Risk-return ratio</strong>, on the full estimates of D, V and C: (Ps × S − (D + V + C)) / (D + V + C) = {riskReturnRatio.toFixed(2)}
                </p>
              )}
            </div>
          ) : null}

          {/* All formulas reference */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              All Gate Formulas
            </p>
            <div className="space-y-2">
              {GATE_FORMULAS.map((f) => (
                <div
                  key={f.gate}
                  className={`rounded p-2 text-xs ${
                    f.gate === gateNumber
                      ? 'bg-warning/10 font-medium'
                      : 'bg-muted/30'
                  }`}
                >
                  <strong>{f.label}:</strong>{' '}
                  <span className="font-mono">{f.formula}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{GATE_2_PAYOFF_NOTE}</p>
          </div>

          {/* Cooper citation */}
          <p className="text-xs text-muted-foreground italic">
            Cooper, R.G. (2023). &quot;Expected Commercial Value for New-Product Project Valuation
            When High Uncertainty Exists.&quot; IEEE Engineering Management Review, 51(2), 75–87,
            Appendix B.
          </p>
        </CardContent>
      ) : null}
    </Card>
  );
});
