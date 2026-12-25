'use client';

import { useId, useState, type FormEvent } from 'react';
import { FieldError } from '@/shared/components/FieldError';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { RATER_NAME_MAX } from '@/modules/prism/model';

export interface RaterNameFormProps {
  label: string;
  submitLabel: string;
  initialName?: string;
  /** Takes the name; returns why it can't, or null once it is done. */
  onSubmit: (name: string) => string | null;
  /** Without it the form has no Cancel: it stays until there is a name. */
  onCancel?: () => void;
  autoFocus?: boolean;
}

/** One name field and its button: adds a rater, renames one, or asks whose card an unnamed one is. */
export function RaterNameForm({ label, submitLabel, initialName = '', onSubmit, onCancel, autoFocus = false }: RaterNameFormProps) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const refused = onSubmit(name);
    setError(refused);
    if (refused === null) setName('');
  };

  return (
    <form
      onSubmit={submit}
      data-editing={name.trim() !== ''}
      noValidate
      onKeyDown={(event) => {
        if (event.key === 'Escape') onCancel?.();
      }}
      className="flex flex-col gap-1.5"
    >
      <Label htmlFor={id}>{label}</Label>
      <div className="flex flex-wrap gap-2">
        <Input
          id={id}
          value={name}
          maxLength={RATER_NAME_MAX}
          autoComplete="off"
          autoFocus={autoFocus}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={error !== null}
          aria-describedby={error ? `${id}-error` : undefined}
          className="w-auto min-w-36 flex-1 sm:max-w-72"
        />
        <Button type="submit" variant="outline">
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </form>
  );
}
