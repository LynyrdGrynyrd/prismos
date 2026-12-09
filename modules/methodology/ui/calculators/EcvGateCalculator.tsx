'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { calculateEcvForGate } from '@/modules/financials/model';
import { formatCurrencyShort, NO_VALUE } from '@/shared/lib/format-utils';

type Gate = 2 | 3 | 4 | 5;

const GATE_LABELS: Record<Gate, string> = {
  5: 'Gate 5 — Launch',
  4: 'Gate 4 — Testing & Validation',
  3: 'Gate 3 — Development',
  2: 'Gate 2 — Scoping',
};

const GATE_FORMULAS: Record<Gate, string> = {
  5: 'ECV = S × Pc − C',
  4: 'ECV = S × Pc × Pv − C × Pv − V',
  3: 'ECV = S × Ps − C × Pt − V × Pd − D   where Pt = Pd × Pv, Ps = Pc × Pt',
  2: 'ECV = S × Ps × Pf − C × Pt × Pf − V × Pd × Pf − D × Pf − F',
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

const FIELD_S: FieldConfig    = { id: 'ecvg-s',  label: 'S — Payoff (PV of revenues)', isCurrency: true,  min: 0,   step: 100000, placeholder: '8000000' };
const FIELD_PC: FieldConfig   = { id: 'ecvg-pc', label: 'Pc — Commercial success prob (0–1)', isCurrency: false, min: 0, max: 1, step: 0.01, placeholder: '0.6' };
const FIELD_PV: FieldConfig   = { id: 'ecvg-pv', label: 'Pv — Validation success prob (0–1)', isCurrency: false, min: 0, max: 1, step: 0.01, placeholder: '0.8' };
const FIELD_PD: FieldConfig   = { id: 'ecvg-pd', label: 'Pd — Development success prob (0–1)', isCurrency: false, min: 0, max: 1, step: 0.01, placeholder: '0.625' };
const FIELD_PF: FieldConfig   = { id: 'ecvg-pf', label: 'Pf — Feasibility success prob (0–1)', isCurrency: false, min: 0, max: 1, step: 0.01, placeholder: '0.9' };
const FIELD_C: FieldConfig    = { id: 'ecvg-c',  label: 'C — Commercialization cost', isCurrency: true,  min: 0,   step: 10000, placeholder: '500000' };
const FIELD_V: FieldConfig    = { id: 'ecvg-v',  label: 'V — Validation cost', isCurrency: true,  min: 0,   step: 10000, placeholder: '700000' };
const FIELD_D: FieldConfig    = { id: 'ecvg-d',  label: 'D — Development cost', isCurrency: true,  min: 0,   step: 10000, placeholder: '600000' };
const FIELD_F: FieldConfig    = { id: 'ecvg-f',  label: 'F — Feasibility cost', isCurrency: true,  min: 0,   step: 10000, placeholder: '200000' };

const FIELDS_BY_GATE: Record<Gate, FieldConfig[]> = {
  5: [FIELD_S, FIELD_PC, FIELD_C],
  4: [FIELD_S, FIELD_PC, FIELD_PV, FIELD_C, FIELD_V],
  3: [FIELD_S, FIELD_PC, FIELD_PD, FIELD_PV, FIELD_C, FIELD_V, FIELD_D],
  2: [FIELD_S, FIELD_PC, FIELD_PD, FIELD_PV, FIELD_PF, FIELD_C, FIELD_V, FIELD_D, FIELD_F],
};

const DEFAULTS: Record<FieldId, string> = {
  'ecvg-s':  '8000000',
  'ecvg-pc': '0.6',
  'ecvg-pv': '0.8',
  'ecvg-pd': '0.625',
  'ecvg-pf': '0.9',
  'ecvg-c':  '500000',
  'ecvg-v':  '700000',
  'ecvg-d':  '600000',
  'ecvg-f':  '200000',
};

function CurrencyInput({ field, value, onChange }: { field: FieldConfig; value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground text-sm">$</span>
      <Input
        id={field.id}
        type="number"
        min={field.min}
        step={field.step}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="pl-6"
        placeholder={field.placeholder}
      />
    </div>
  );
}

function FieldRow({ field, value, onChange }: { field: FieldConfig; value: string; onChange: (v: string) => void }) {
  return (
    <div
      className="space-y-1.5"
      style={{ animation: 'fadeIn 200ms ease' }}
    >
      <Label htmlFor={field.id}>{field.label}</Label>
      {field.isCurrency ? (
        <CurrencyInput field={field} value={value} onChange={onChange} />
      ) : (
        <Input
          id={field.id}
          type="number"
          min={field.min}
          max={field.max}
          step={field.step}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={field.placeholder}
        />
      )}
    </div>
  );
}

export function EcvGateCalculator() {
  const [gate, setGate] = useState<Gate>(3);
  const [values, setValues] = useState<Record<FieldId, string>>(DEFAULTS);

  function setValue(id: FieldId, v: string) {
    setValues(prev => ({ ...prev, [id]: v }));
  }

  const parsed = useMemo(
    // parseFloat gives NaN for blank or invalid input; the memos below check for it.
    () => Object.fromEntries(Object.entries(values).map(([id, v]) => [id, parseFloat(v)])) as Record<FieldId, number>,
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
    if (required.some(n => isNaN(n))) return null;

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
  }, [gate, parsed]);

  const derivedPt = useMemo(() => {
    const pd = parsed['ecvg-pd'];
    const pv = parsed['ecvg-pv'];
    if (gate < 3 || isNaN(pd) || isNaN(pv)) return null;
    return pd * pv;
  }, [gate, parsed]);

  const derivedPs = useMemo(() => {
    const pc = parsed['ecvg-pc'];
    if (derivedPt === null || isNaN(pc)) return null;
    return pc * derivedPt;
  }, [derivedPt, parsed]);

  const isPositive = ecv !== null && ecv >= 0;

  function handleCopy() {
    const lines = FIELDS_BY_GATE[gate].map(f => `${f.label}: ${values[f.id]}`);
    lines.push(`ECV (${GATE_LABELS[gate]}): ${ecv !== null ? formatCurrencyShort(ecv) : 'N/A'}`);
    void navigator.clipboard.writeText(lines.join('\n'));
  }

  return (
    <div className="space-y-6">
      <style>{`@keyframes fadeIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }`}</style>

      {/* Gate selector */}
      <div className="space-y-2">
        <Label>Gate</Label>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled
            className="cursor-default opacity-50"
          >
            Gate 1
          </Button>
          {([2, 3, 4, 5] as Gate[]).map(g => (
            <Button
              key={g}
              variant={gate === g ? 'default' : 'outline'}
              size="sm"
              onClick={() => setGate(g)}
            >
              Gate {g}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Gate 1: Too early for ECV — use PRISM scorecard only
        </p>
      </div>

      {/* Active formula */}
      <div className="rounded-md bg-muted px-4 py-3 font-mono text-sm text-muted-foreground" style={{ animation: 'fadeIn 200ms ease' }}>
        {GATE_FORMULAS[gate]}
      </div>

      {/* Conditional inputs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {FIELDS_BY_GATE[gate].map(field => (
          <FieldRow
            key={field.id}
            field={field}
            value={values[field.id] ?? ''}
            onChange={v => setValue(field.id, v)}
          />
        ))}
      </div>

      {/* Derived probabilities */}
      {gate >= 3 && (derivedPt !== null || derivedPs !== null) && (
        <div className="rounded-md border bg-muted/50 px-4 py-3 text-sm space-y-1" style={{ animation: 'fadeIn 200ms ease' }}>
          <p className="font-medium text-muted-foreground mb-1.5">Derived Probabilities</p>
          {derivedPt !== null && (
            <div className="flex justify-between">
              <span className="font-mono text-muted-foreground">Pt = Pd × Pv</span>
              <span className="font-semibold tabular-nums">{derivedPt.toFixed(4)}</span>
            </div>
          )}
          {derivedPs !== null && (
            <div className="flex justify-between">
              <span className="font-mono text-muted-foreground">Ps = Pc × Pt</span>
              <span className="font-semibold tabular-nums">{derivedPs.toFixed(4)}</span>
            </div>
          )}
        </div>
      )}

      {/* Result */}
      <div className="flex items-center justify-between rounded-lg border px-5 py-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {GATE_LABELS[gate]} — Expected Commercial Value
          </p>
          <p
            className={`mt-1 text-3xl font-bold tabular-nums ${
              ecv === null
                ? 'text-muted-foreground'
                : isPositive
                ? 'text-green-600 dark:text-green-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {ecv === null ? NO_VALUE : formatCurrencyShort(ecv)}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleCopy}>
          Copy Values
        </Button>
      </div>
    </div>
  );
}
