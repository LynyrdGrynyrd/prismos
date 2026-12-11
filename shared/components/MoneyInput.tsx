'use client';

import { forwardRef, useState, type ComponentProps } from 'react';
import { Input } from '@/shared/ui/input';
import { formatNumberWithCommas } from '@/shared/lib/format-utils';

export interface MoneyInputProps extends Omit<ComponentProps<typeof Input>, 'type' | 'value' | 'onChange'> {
  /** A number, or the raw text while it is empty or not yet a number. */
  value: number | string;
  /** Gets a number when the text reads as one (commas ignored), else the raw text. */
  onChange: (value: number | string) => void;
}

/**
 * A money field that shows "1,400,000" and hands the form a number, so schemas and the DAL see
 * the same values as with a number input. While focused it keeps the text as typed (commas are
 * ignored when reading it); on blur it groups the digits again. Changing the text on focus would
 * move the caret and drop a Tab selection.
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
      value={draft ?? (formatNumberWithCommas(value) || String(value))}
      onChange={(event) => {
        // A pasted "$1,400,000" keeps its digits.
        const text = event.target.value.replace(/[$\s]/g, '');
        // Like a number field: keystrokes that cannot be part of an amount are ignored.
        if (!/^-?[\d,]*\.?\d*$/.test(text)) return;
        setDraft(text);
        const plain = text.replace(/,/g, '');
        const number = Number(plain);
        onChange(plain !== '' && plain !== '-' && Number.isFinite(number) ? number : text);
      }}
      onBlur={(event) => {
        setDraft(null);
        onBlur?.(event);
      }}
    />
  );
});
