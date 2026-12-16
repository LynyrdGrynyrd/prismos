'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/shared/ui/button';
import { calculateEcvForGate, GATE_2_PAYOFF_NOTE, GATE_ECV_FORMULA } from '@/modules/financials/model';
import { formatCurrencyShort, formatPercent, NO_VALUE } from '@/shared/lib/format-utils';
import { EcvResult } from './EcvResult';
import { copyValues } from './copy-values';
import { amountError, CalculatorField, probabilityError } from './CalculatorField';

type Gate = 2 | 3 | 4 | 5;

const GATE_LABELS: Record<Gate, string> = {
  5: 'Gate 5 — Launch',
  4: 'Gate 4 — Testing & Validation',
  3: 'Gate 3 — Development',
  2: 'Gate 2 — Business Case',
};

const GATE_FORMULAS: Record<Gate, string> = {
  ...GATE_ECV_FORMULA,
  3: `${GATE_ECV_FORMULA[3]}   where Pt = Pd × Pv, Ps = Pc × Pt`,
  2: `${GATE_ECV_FORMULA[2]}   where Pt = Pd × Pv, Ps = Pc × Pt`,
};

type FieldId = 'ecvg-s' | 'ecvg-pc' | 'ecvg-pv' | 'ecvg-pd' | 'ecvg-pf' | 'ecvg-c' | 'ecvg-v' | 'ecvg-d' | 'ecvg-f';

interface FieldConfig {
  id: FieldId;
  label: string;
  isCurrency: boolean;
  min: number;
  max?: number;
  step: number;
  placeholder: string;
}

const FIELD_S: FieldConfig    = { id: 'ecvg-s',  label: 'S — Payoff (PV of earnings)', isCurrency: true,  min: 0,   step: 100000, placeholder: '8000000' };
const FIELD_PC: FieldConfig   = { id: 'ecvg-pc', label: 'Pc — Commercial success probability (%)', isCurrency: false, min: 0, max: 100, step: 0.1, placeholder: '60' };
const FIELD_PV: FieldConfig   = { id: 'ecvg-pv', label: 'Pv — Validation success probability (%)', isCurrency: false, min: 0, max: 100, step: 0.1, placeholder: '80' };
const FIELD_PD: FieldConfig   = { id: 'ecvg-pd', label: 'Pd — Development success probability (%)', isCurrency: false, min: 0, max: 100, step: 0.1, placeholder: '62.5' };
const FIELD_PF: FieldConfig   = { id: 'ecvg-pf', label: 'Pf — Feasibility success probability (%)', isCurrency: false, min: 0, max: 100, step: 0.1, placeholder: '90' };
const FIELD_C: FieldConfig    = { id: 'ecvg-c',  label: 'C — Commercialization cost', isCurrency: true,  min: 0,   step: 10000, placeholder: '500000' };
const FIELD_V: FieldConfig    = { id: 'ecvg-v',  label: 'V — Validation cost', isCurrency: true,  min: 0,   step: 10000, placeholder: '700000' };
const FIELD_D: FieldConfig    = { id: 'ecvg-d',  label: 'D — Development cost', isCurrency: true,  min: 0,   step: 10000, placeholder: '600000' };
const FIELD_F: FieldConfig    = { id: 'ecvg-f',  label: 'F — Feasibility cost', isCurrency: true,  min: 0,   step: 10000, placeholder: '200000' };

const PERCENT_IDS: ReadonlySet<string> = new Set([FIELD_PC.id, FIELD_PV.id, FIELD_PD.id, FIELD_PF.id]);

const FIELDS_BY_GATE: Record<Gate, FieldConfig[]> = {
  5: [FIELD_S, FIELD_PC, FIELD_C],
  4: [FIELD_S, FIELD_PC, FIELD_PV, FIELD_C, FIELD_V],
  3: [FIELD_S, FIELD_PC, FIELD_PD, FIELD_PV, FIELD_C, FIELD_V, FIELD_D],
  2: [FIELD_S, FIELD_PC, FIELD_PD, FIELD_PV, FIELD_PF, FIELD_C, FIELD_V, FIELD_D, FIELD_F],
};

const DEFAULTS: Record<FieldId, string> = {
  'ecvg-s':  '8000000',
  'ecvg-pc': '60',
  'ecvg-pv': '80',
  'ecvg-pd': '62.5',
  'ecvg-pf': '90',
  'ecvg-c':  '500000',
  'ecvg-v':  '700000',
  'ecvg-d':  '600000',
  'ecvg-f':  '200000',
};

export function EcvGateCalculator() {
  const [gate, setGate] = useState<Gate>(3);
  const [values, setValues] = useState<Record<FieldId, string>>(DEFAULTS);

  function setValue(id: FieldId, v: string) {
    setValues(prev => ({ ...prev, [id]: v }));
  }

  // Only the gate's own fields count: a hidden field cannot be fixed (C-13).
  const errors = Object.fromEntries(
    FIELDS_BY_GATE[gate].map((f) => [f.id, f.isCurrency ? amountError(values[f.id]) : probabilityError(values[f.id])]),
  ) as Partial<Record<FieldId, string | null>>;
  const invalid = Object.values(errors).some((error) => error !== null);

  const parsed = useMemo(
    // parseFloat gives NaN for blank or invalid input; the memos below check for it. A probability is typed as a percent.
    () =>
      Object.fromEntries(
        Object.entries(values).map(([id, v]) => [id, PERCENT_IDS.has(id) ? parseFloat(v) / 100 : parseFloat(v)]),
      ) as Record<FieldId, number>,
    [values],
  );

  const ecv = useMemo(() => {
    const s  = parsed['ecvg-s'];
    const pc = parsed['ecvg-pc'];
    const pd = parsed['ecvg-pd'];
    const pv = parsed['ecvg-pv'];
    const pf = parsed['ecvg-pf'];
    const c  = parsed['ecvg-c'];
    const v  = parsed['ecvg-v'];
    const d  = parsed['ecvg-d'];
    const f  = parsed['ecvg-f'];

    const required = FIELDS_BY_GATE[gate].map(f => parsed[f.id]);
    if (invalid || required.some(n => isNaN(n))) return null;

    // Pass zeroed-out values for unused params — calculateEcvForGate ignores them per gate
    return calculateEcvForGate(
      gate,
      isNaN(s)  ? 0 : s,
      isNaN(pc) ? 0 : pc,
      isNaN(pd) ? 0 : pd,
      isNaN(pv) ? 0 : pv,
      isNaN(pf) ? 0 : pf,
      isNaN(c)  ? 0 : c,
      isNaN(v)  ? 0 : v,
      isNaN(d)  ? 0 : d,
      isNaN(f)  ? 0 : f,
    );
  }, [gate, invalid, parsed]);

  const derivedPt = useMemo(() => {
    const pd = parsed['ecvg-pd'];
    const pv = parsed['ecvg-pv'];
    // Gates 2 and 3 are written in Pt and Ps. At Gate 4 development has passed and the formula uses
    // Pc × Pv; at Gate 5 only Pc is left, so the Pd and Pv fields are hidden there.
    if (gate > 3 || invalid || isNaN(pd) || isNaN(pv)) return null;
    return pd * pv;
  }, [gate, invalid, parsed]);

  const derivedPs = useMemo(() => {
    const pc = parsed['ecvg-pc'];
    if (derivedPt === null || isNaN(pc)) return null;
    return pc * derivedPt;
  }, [derivedPt, parsed]);

  function handleCopy() {
    const lines = FIELDS_BY_GATE[gate].map(f => `${f.label}: ${values[f.id]}`);
    lines.push(`ECV (${GATE_LABELS[gate]}): ${ecv !== null ? formatCurrencyShort(ecv) : NO_VALUE}`);
    void copyValues(lines.join('\n'));
  }

  return (
    <div className="space-y-6">

      {/* Gate selector */}
      <div className="space-y-2">
        <p id="ecvg-gate-label" className="text-sm font-medium leading-none">Gate</p>
        {/* Toggle buttons in a named group: the selected gate is pressed, not only filled (C-14). */}
        <div role="group" aria-labelledby="ecvg-gate-label" className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled
            aria-pressed={false}
            aria-describedby="ecvg-gate1-note"
            className="cursor-default opacity-50"
          >
            Gate 1
          </Button>
          {([2, 3, 4, 5] as Gate[]).map(g => (
            <Button
              key={g}
              variant={gate === g ? 'default' : 'outline'}
              size="sm"
              aria-pressed={gate === g}
              onClick={() => setGate(g)}
            >
              Gate {g}
            </Button>
          ))}
        </div>
        {/* Why Gate 1 is off, for the button alone rather than as helper text (C-27). */}
        <span id="ecvg-gate1-note" className="sr-only">
          Too early for ECV: use the PRISM scorecard only.
        </span>
      </div>

      {/* Active formula */}
      <div className="rounded-md bg-muted px-4 py-3 font-mono text-sm text-muted-foreground animate-in fade-in slide-in-from-top-1 duration-200">
        {GATE_FORMULAS[gate]}
        {gate === 2 ? <p className="mt-2 font-sans text-xs">{GATE_2_PAYOFF_NOTE}</p> : null}
      </div>

      {/* Conditional inputs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {FIELDS_BY_GATE[gate].map(field => (
          <div key={field.id} className="animate-in fade-in slide-in-from-top-1 duration-200">
            <CalculatorField
              id={field.id}
              label={field.label}
              value={values[field.id]}
              onChange={v => setValue(field.id, v)}
              error={errors[field.id] ?? null}
              money={field.isCurrency}
              min={field.min}
              max={field.max}
              step={field.step}
              placeholder={field.placeholder}
            />
          </div>
        ))}
      </div>

      {/* Derived probabilities */}
      {(derivedPt !== null || derivedPs !== null) && (
        <div className="rounded-md border bg-muted/50 px-4 py-3 text-sm space-y-1 animate-in fade-in slide-in-from-top-1 duration-200">
          <p className="font-medium text-muted-foreground mb-1.5">Derived Probabilities</p>
          {derivedPt !== null && (
            <div className="flex justify-between">
              <span className="font-mono text-muted-foreground">Pt = Pd × Pv</span>
              <span className="font-semibold tabular-nums">{formatPercent(derivedPt * 100)}</span>
            </div>
          )}
          {derivedPs !== null && (
            <div className="flex justify-between">
              <span className="font-mono text-muted-foreground">Ps = Pc × Pt</span>
              <span className="font-semibold tabular-nums">{formatPercent(derivedPs * 100)}</span>
            </div>
          )}
        </div>
      )}

      <EcvResult label={`${GATE_LABELS[gate]} — Expected Commercial Value`} ecv={ecv} onCopy={handleCopy} />
    </div>
  );
}
