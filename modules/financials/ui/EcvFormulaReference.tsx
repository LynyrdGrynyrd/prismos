'use client';

import { memo, useState } from 'react';
import { ChevronDown, ChevronRight, BookOpen } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Button } from '@/shared/ui/button';
import type { ProjectFinancials } from '@/modules/financials/model/project-financials';
import { GATE_2_PAYOFF_NOTE, PS_PC_PT_LABEL, derivedSuccess } from '@/modules/financials/model';
import { NO_VALUE, formatPercent } from '@/shared/lib/format-utils';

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
    formula: 'ECV = S x Pc - C',
    description: 'Pre-launch: only commercialization cost remains.',
  },
  {
    gate: 4,
    label: 'Gate 4',
    formula: 'ECV = S x Pc x Pv - C x Pv - V',
    description: 'Post-development: testing/validation still ahead.',
  },
  {
    gate: 3,
    label: 'Gate 3',
    formula: 'ECV = S x Ps - C x Pt - V x Pd - D',
    description: 'Development, validation and launch remain. Ps = Pc x Pt, Pt = Pd x Pv.',
  },
  {
    gate: 2,
    label: 'Gate 2',
    formula: 'ECV = S x Ps x Pf - C x Pt x Pf - V x Pd x Pf - D x Pf - F',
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

  const pd = financials.probabilityDevelopmentSuccess;
  const pv = financials.probabilityValidationSuccess;
  const pc = financials.probabilityCommercialSuccess;
  const pf = financials.probabilityFeasibilitySuccess;
  const { pt, ps } = derivedSuccess(pc, pd, pv);
  const s = financials.pv; // S = payoff = PV of future earnings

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
          <div className="rounded-lg border-2 border-amber-300 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950/50">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
              Active: {activeFormula.label}
            </p>
            <p className="mt-1 font-mono text-sm font-semibold">
              {activeFormula.formula}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {activeFormula.description}
            </p>
          </div>

          {/* Current values */}
          {gateNumber > 1 ? (
            <div className="rounded-lg border bg-muted/50 p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Current Values
              </p>
              <div className="grid gap-2 text-xs sm:grid-cols-2">
                <span><strong>S</strong> (payoff/PV) = ${s.toLocaleString()}</span>
                <span><strong>Pc</strong> (commercial) = {formatPercent(pc * 100)}</span>
                <span><strong>Pd</strong> (development) = {formatPercent(pd * 100)}</span>
                <span><strong>Pv</strong> (validation) = {formatPercent(pv * 100)}</span>
                <span><strong>Pf</strong> (feasibility) = {formatPercent(pf * 100)}</span>
                <span><strong>Pt</strong> = Pd x Pv = {formatPercent(pt * 100)}</span>
                <span><strong>{PS_PC_PT_LABEL}</strong> = {formatPercent(ps * 100)}</span>
                <span><strong>D</strong> (dev cost) = ${financials.devCost.toLocaleString()}</span>
                <span><strong>C</strong> (comm cost) = ${financials.commercializationCost.toLocaleString()}</span>
                <span><strong>V</strong> (validation cost) = ${financials.validationCost.toLocaleString()}</span>
                <span><strong>F</strong> (feasibility cost) = ${financials.feasibilityCost.toLocaleString()}</span>
              </div>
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
                      ? 'bg-amber-100 font-medium dark:bg-amber-950/50'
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
          <p className="text-[11px] text-muted-foreground italic">
            Cooper, R.G. (2023). &quot;Expected Commercial Value for New-Product Project Valuation
            When High Uncertainty Exists.&quot; IEEE Engineering Management Review, 51(2), 75–87,
            Appendix B.
          </p>
        </CardContent>
      ) : null}
    </Card>
  );
});
