'use client';

import { forwardRef, useState, type ComponentProps } from 'react';
import { Input } from '@/shared/ui/input';
import { formatNumberWithCommas } from '@/shared/lib/format-utils';

export interface MoneyInputProps extends Omit<ComponentProps<typeof Input>, 'type' | 'value' | 'onChange'> {
  /** A number, or the raw text while it is empty or not yet a number. */
  value: number | string;
  /** Gets a number when the text reads as an amount, else the text as typed, for the form to refuse. */
  onChange: (value: number | string) => void;
}

const AMOUNT = /^-?(?:\d+|\d{1,3}(?:,\d{3})+)?,?(?:\.\d*)?(?:e\d+)?([kmb])?$/i;
const SUFFIX: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9 };

/** The amount a text states, with thousands in groups and k, M or B as the app writes them; null when it states none, or reads two ways, as "1,5" does. */
function readAmount(text: string): number | null {
  const match = AMOUNT.exec(text);
  if (!match || !/\d/.test(text)) return null;
  const [, suffix = ''] = match;
  const amount = Number(text.slice(0, text.length - suffix.length).replaceAll(',', '')) * (SUFFIX[suffix.toLowerCase()] ?? 1);
  // Cents are the smallest amount: 1.1M is 1,100,000, not 1,100,000.0000000001.
  return Number.isFinite(amount) ? (suffix ? Math.round(amount * 100) / 100 : amount) : null;
}

/**
 * A money field that shows "1,400,000" and hands the form a number, so schemas and the DAL see
 * the same values as with a number input. "1.4M" is read too, since the app writes amounts so. While
 * focused it keeps the text as typed; on blur it groups the digits again. Changing the text on focus
 * would move the caret and drop a Tab selection. No keystroke is dropped: "1.2M" without its M would
 * be stored as $1.20.
 */
export const MoneyInput = forwardRef<HTMLInputElement, MoneyInputProps>(function MoneyInput(
  { value, onChange, onBlur, ...props },
  ref,
) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <Input
      {...props}
      ref={ref}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={draft ?? (Number.isNaN(Number(value)) ? value : formatNumberWithCommas(value) || String(value))}
      onChange={(event) => {
        // A pasted "$1,400,000" keeps its digits.
        const text = event.target.value.replace(/[$\s]/g, '');
        setDraft(text);
        onChange(readAmount(text) ?? text);
      }}
      onBlur={(event) => {
        setDraft(null);
        onBlur?.(event);
      }}
    />
  );
});
