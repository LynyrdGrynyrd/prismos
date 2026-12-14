'use client';

import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';

export const PROBABILITY_ERROR = 'Enter a probability from 0 to 1.';
export const AMOUNT_ERROR = 'Enter an amount of $0 or more.';
export const POSITIVE_AMOUNT_ERROR = 'Enter an amount above $0.';

/** A probability outside 0-1, or null. An empty field has no error: the result shows NO_VALUE. */
export function probabilityError(text: string): string | null {
  const n = parseFloat(text);
  return n < 0 || n > 1 ? PROBABILITY_ERROR : null;
}

/** A negative amount, or null. */
export function amountError(text: string): string | null {
  return parseFloat(text) < 0 ? AMOUNT_ERROR : null;
}

/** An amount of $0 or less, which no ratio can divide by, or null. */
export function positiveAmountError(text: string): string | null {
  return parseFloat(text) <= 0 ? POSITIVE_AMOUNT_ERROR : null;
}

export interface CalculatorFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Shown under the field and tied to it; the calculator shows NO_VALUE while any field has one (C-13). */
  error: string | null;
  /** A dollar amount, shown after a $. */
  money?: boolean;
  min?: number | undefined;
  max?: number | undefined;
  step?: number | undefined;
  placeholder?: string | undefined;
}

/** One calculator input with its label and its error. */
export function CalculatorField({ id, label, value, onChange, error, money = false, min, max, step, placeholder }: CalculatorFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        {money && (
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">$</span>
        )}
        <Input
          id={id}
          type="number"
          {...(min !== undefined && { min })}
          {...(max !== undefined && { max })}
          {...(step !== undefined && { step })}
          {...(placeholder !== undefined && { placeholder })}
          {...(error && { 'aria-invalid': true, 'aria-describedby': `${id}-error` })}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={money ? 'pl-6' : undefined}
        />
      </div>
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
