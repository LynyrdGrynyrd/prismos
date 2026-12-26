'use client';

import { useId, useState, type FormEvent } from 'react';
import { FieldError } from '@/shared/components/FieldError';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import type { ProjectAssumption } from '@/modules/projects/model';

/** What the test of an assumption showed. An answer given before can be changed, or taken back. */
export function AnswerForm({ assumption: { text, result }, onSave, onClear, onCancel }: {
  assumption: ProjectAssumption;
  onSave: (answer: { held: boolean; note?: string }) => Promise<void>;
  onClear: () => Promise<void>;
  onCancel: () => void;
}) {
  const id = useId();
  const [held, setHeld] = useState(result?.held);
  const [note, setNote] = useState(result?.note ?? '');
  const [missed, setMissed] = useState(false);
  const [saving, setSaving] = useState(false);

  /** One save at a time; a refused one leaves the form as it was filled in. */
  const once = async (save: () => Promise<void>) => {
    if (saving) return;
    setSaving(true);
    await save();
    setSaving(false);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (held === undefined) {
      setMissed(true);
      return;
    }
    void once(() => onSave({ held, ...(note.trim() ? { note: note.trim() } : {}) }));
  };

  return (
    <form data-editing noValidate aria-label={`${result ? 'Edit' : 'Settle'} ${text}`} className="flex flex-col gap-3 rounded-md border p-3" onSubmit={submit}>
      <p className="text-sm font-medium">{text}</p>
      <div className="flex flex-col gap-1.5">
        <div role="group" aria-label="Answer" aria-describedby={missed ? `${id}-answer` : undefined} className="flex gap-1">
          {[true, false].map((option) => (
            <Button
              key={String(option)}
              type="button"
              size="sm"
              variant={held === option ? 'default' : 'outline'}
              aria-pressed={held === option}
              autoFocus={option === (result?.held ?? true)}
              className="h-8"
              onClick={() => {
                setHeld(option);
                setMissed(false);
              }}
            >
              {option ? 'Held up' : 'Proved wrong'}
            </Button>
          ))}
        </div>
        {missed && <FieldError id={`${id}-answer`}>Pick an answer</FieldError>}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-note`} className="text-xs">What the test showed</Label>
        <Input id={`${id}-note`} value={note} onChange={(event) => setNote(event.target.value)} className="h-8 text-sm" />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" className="h-8" disabled={saving}>Save</Button>
        <Button type="button" size="sm" variant="ghost" className="h-8" onClick={onCancel}>Cancel</Button>
        {result && (
          <Button type="button" size="sm" variant="ghost" className="h-8" disabled={saving} onClick={() => void once(onClear)}>
            Clear answer
          </Button>
        )}
      </div>
    </form>
  );
}
