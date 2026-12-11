'use client';

import { forwardRef, useState, type ComponentProps } from 'react';
import { Input } from '@/shared/ui/input';
import { formatNumberWithCommas } from '@/shared/lib/format-utils';

export interface MoneyInputProps extends Omit<ComponentProps<typeof Input>, 'type' | 'value' | 'onChange'> {
  /** A number, or the raw text while it is empty or not a number. */
  value: number | string;
  /** Gets a number when the text reads as one (commas ignored), else the raw text. */
  onChange: (value: number | string) => void;
}

/**
 * A money field: "1,400,000" when not focused, plain digits while typing. The form receives a
 * number, so schemas and the DAL see the same values as with a number input.
 */
export const MoneyInput = forwardRef<HTMLInputElement, MoneyInputProps>(function MoneyInput(
  { value, onChange, onFocus, onBlur, ...props },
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
      onFocus={(event) => {
        setDraft(String(value).replace(/,/g, ''));
        onFocus?.(event);
      }}
      onChange={(event) => {
        const text = event.target.value;
        setDraft(text);
        const plain = text.replace(/,/g, '').trim();
        const number = Number(plain);
        onChange(plain !== '' && Number.isFinite(number) ? number : text);
      }}
      onBlur={(event) => {
        setDraft(null);
        onBlur?.(event);
      }}
    />
  );
});
