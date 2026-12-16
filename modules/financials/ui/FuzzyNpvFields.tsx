'use client';

import type { FuzzyPayoffInputs } from '@/modules/financials/model/fuzzy-payoff-schema';
import { FieldError } from '@/shared/components/FieldError';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { Label } from '@/shared/ui/label';

/** A field holds its text until it reads as a number, so "-" and "12." survive typing (B-03, C-01). */
export type NpvField = number | string;
export type NpvFields = Record<keyof FuzzyPayoffInputs, NpvField>;

const FIELDS = [
  { key: 'npvPessimistic', id: 'fpom-pess', label: 'Pessimistic NPV ($)' },
  { key: 'npvMostLikely', id: 'fpom-ml', label: 'Most-Likely NPV ($)' },
  { key: 'npvOptimistic', id: 'fpom-opt', label: 'Optimistic NPV ($)' },
] as const;

/** The three NPVs as numbers once each field reads as one, else null. */
export function fuzzyNpvs({ npvPessimistic, npvMostLikely, npvOptimistic }: NpvFields): FuzzyPayoffInputs | null {
  return typeof npvPessimistic === 'number' && typeof npvMostLikely === 'number' && typeof npvOptimistic === 'number'
    ? { npvPessimistic, npvMostLikely, npvOptimistic }
    : null;
}

interface FuzzyNpvFieldsProps {
  fields: NpvFields;
  onChange: (fields: NpvFields) => void;
  /** The three are out of order: each field is marked and the error says why. */
  invalid: boolean;
  /** Appended to each id, so two forms can share a page and e2e can tell them apart. */
  idSuffix?: string;
}

/** The pessimistic, most-likely and optimistic NPVs of the Fuzzy Pay-Off method, with their range error. */
export function FuzzyNpvFields({ fields, onChange, invalid, idSuffix = '' }: FuzzyNpvFieldsProps) {
  const errorId = `fpom-range-error${idSuffix}`;
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {FIELDS.map(({ key, id, label }) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={`${id}${idSuffix}`}>{label}</Label>
            <MoneyInput
              id={`${id}${idSuffix}`}
              value={fields[key]}
              onChange={(value) => onChange({ ...fields, [key]: value })}
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? errorId : undefined}
              className="tabular-nums"
            />
          </div>
        ))}
      </div>
      {invalid && <FieldError id={errorId}>Pessimistic must be below optimistic, with most likely between them.</FieldError>}
    </>
  );
}
