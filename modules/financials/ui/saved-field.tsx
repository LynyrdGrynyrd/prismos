'use client';

import { useId, useState, type ComponentProps, type KeyboardEvent } from 'react';
import { FieldError } from '@/shared/components/FieldError';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { formatNumberWithCommas, fractionToPercent } from '@/shared/lib/format-utils';
import { Input } from '@/shared/ui/input';

type Typed = number | string;
type Read<V> = { value: V } | { error: string };

/**
 * A field that saves itself when it is left or on Enter. Until it is edited it shows the stored value,
 * so an undo or an estimate made elsewhere reaches it. An entry that can't be saved stays as typed,
 * with its reason, until it is edited or the stored value changes. Typing the value it shows is no
 * edit, unless that value is only a default (`isDefault`): then it is someone's own answer.
 */
function useSavedField<V>(shown: Typed, read: (typed: Typed) => Read<V>, save: (value: V) => void, isDefault = false) {
  const errorId = useId();
  const [typed, setTyped] = useState<Typed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastShown, setLastShown] = useState(shown);
  if (lastShown !== shown) {
    setLastShown(shown);
    if (error !== null) {
      setTyped(null);
      setError(null);
    }
  }

  const commit = () => {
    if (typed === null) return;
    const result = read(typed);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setTyped(null);
    if (isDefault || String(typed) !== String(shown)) save(result.value);
  };

  return {
    value: typed ?? shown,
    isTyped: typed !== null,
    edit: (next: Typed) => {
      setTyped(next);
      setError(null);
    },
    commit,
    commitOnEnter: (event: KeyboardEvent) => {
      if (event.key === 'Enter') commit();
    },
    error,
    errorId,
  };
}

interface Bounds {
  min?: number;
  max?: number;
}

type AmountFieldProps = Omit<ComponentProps<typeof MoneyInput>, 'value' | 'onChange' | 'onBlur' | 'min' | 'max'> &
  Bounds & {
    /** The stored amount; null shows an empty field. */
    value: number | null;
    /** Gets null when the field is left empty, unless it is `required`. */
    onSave: (value: number | null) => void;
  };

/** An amount with grouped digits, saved when it is left. */
export function AmountField({ value, onSave, min = -Infinity, max = Infinity, required, ...input }: AmountFieldProps) {
  const read = (typed: Typed): Read<number | null> => {
    if (typed === '' && !required) return { value: null };
    if (typeof typed !== 'number') return { error: 'Enter an amount' };
    if (typed >= min && typed <= max) return { value: typed };
    return { error: max === Infinity ? `Enter ${min} or more` : `Enter ${formatNumberWithCommas(min)} to ${formatNumberWithCommas(max)}` };
  };
  const field = useSavedField(value ?? '', read, onSave);
  return (
    <>
      <MoneyInput
        onKeyDown={field.commitOnEnter}
        {...input}
        value={field.value}
        data-editing={field.isTyped}
        onChange={field.edit}
        onBlur={field.commit}
        aria-required={required || undefined}
        aria-invalid={field.error !== null || undefined}
        aria-describedby={[input['aria-describedby'], field.error !== null && field.errorId].filter(Boolean).join(' ') || undefined}
      />
      {field.error !== null && <FieldError id={field.errorId} className="mt-1">{field.error}</FieldError>}
    </>
  );
}

type PercentFieldProps = Omit<ComponentProps<typeof Input>, 'type' | 'value' | 'onChange' | 'onBlur' | 'min' | 'max'> &
  Bounds & {
    /** The stored fraction: 0.05 shows 5. */
    value: number;
    onSave: (fraction: number) => void;
    /** Nobody has entered the value yet: typing the same one enters it. */
    isDefault?: boolean;
  };

/** A probability or a rate, typed as a percent, stored as a fraction and saved when it is left. Its bounds are fractions too. */
export function PercentField({ value, onSave, isDefault, min = 0, max = 1, ...input }: PercentFieldProps) {
  const [low, high] = [fractionToPercent(min), fractionToPercent(max)];
  const read = (typed: Typed): Read<number> => {
    // A blank field is no answer, not 0%.
    const percent = String(typed).trim() === '' ? Number.NaN : Number(typed);
    return percent >= low && percent <= high ? { value: percent / 100 } : { error: `Enter a percent from ${low} to ${high}` };
  };
  const field = useSavedField(fractionToPercent(value), read, onSave, isDefault);
  return (
    <>
      <Input
        onKeyDown={field.commitOnEnter}
        {...input}
        type="number"
        min={low}
        max={high}
        step="any"
        value={field.value}
        data-editing={field.isTyped}
        onChange={(event) => field.edit(event.target.value)}
        onBlur={field.commit}
        aria-invalid={field.error !== null || undefined}
        aria-describedby={field.error === null ? undefined : field.errorId}
      />
      {field.error !== null && <FieldError id={field.errorId} className="mt-1">{field.error}</FieldError>}
    </>
  );
}
