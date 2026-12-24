'use client';

import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { FieldError } from '@/shared/components/FieldError';

export const PROBABILITY_ERROR = 'Enter a probability from 0 to 100%.';
export const AMOUNT_ERROR = 'Enter an amount of $0 or more.';
export const POSITIVE_AMOUNT_ERROR = 'Enter an amount above $0.';

/** The number a field holds; NaN when it is empty or holds none, never the digits a text such as "1.000.000" starts with. */
export const typedNumber = (text: string): number => (text.trim() === '' ? NaN : Number(text));

/** A probability, typed as a percent, outside 0-100, or null. An empty field has no error: the result shows NO_VALUE. */
export function probabilityError(text: string): string | null {
  const n = typedNumber(text);
  return n < 0 || n > 100 ? PROBABILITY_ERROR : null;
}

/** A negative amount or a text that is none, or null. */
export function amountError(text: string): string | null {
  return text.trim() !== '' && !(typedNumber(text) >= 0) ? AMOUNT_ERROR : null;
}

/** An amount of $0 or less, which no ratio can divide by, or null. */
export function positiveAmountError(text: string): string | null {
  return text.trim() !== '' && !(typedNumber(text) > 0) ? POSITIVE_AMOUNT_ERROR : null;
}

export interface CalculatorFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Shown under the field and tied to it; the calculator shows NO_VALUE while any field has one. */
  error: string | null;
  /** A dollar amount: shown after a $ and grouped as "8,000,000", as in the project forms. */
  money?: boolean;
  min?: number | undefined;
  max?: number | undefined;
  step?: number | undefined;
  placeholder?: string | undefined;
}

/** One calculator input with its label and its error. */
export function CalculatorField({ id, label, value, onChange, error, money = false, min, max, step, placeholder }: CalculatorFieldProps) {
  const errorProps = error ? { 'aria-invalid': true, 'aria-describedby': `${id}-error` } : {};
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        {money && (
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">$</span>
        )}
        {money ? (
          <MoneyInput
            id={id}
            {...errorProps}
            value={value}
            onChange={(amount) => onChange(String(amount))}
            className="pl-6"
          />
        ) : (
          <Input
            id={id}
            type="number"
            {...(min !== undefined && { min })}
            {...(max !== undefined && { max })}
            {...(step !== undefined && { step })}
            {...(placeholder !== undefined && { placeholder })}
            {...errorProps}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        )}
      </div>
      {error && (
        <FieldError id={`${id}-error`}>
          {error}
        </FieldError>
      )}
    </div>
  );
}
