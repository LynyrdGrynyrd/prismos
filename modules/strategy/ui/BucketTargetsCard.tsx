'use client';

import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { FieldError } from '@/shared/components/FieldError';

const FIELD_ERROR = 'Enter a target from 0 to 100.';

/** The strategic bucket targets, which must sum to 100%, with their own Save. */
export function BucketTargetsCard() {
  const savedBuckets = useStore((s) => s.portfolioSettings.strategicBuckets);
  const updateBucketTargets = useStore((s) => s.updateBucketTargets);
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:portfolio-config'));
  // Raw text per bucket typed in since the last save, so a field can be cleared while typing; parsed on Save. The rest show the stored target.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const inputs = savedBuckets.map((b) => typed[b.id] ?? String(b.targetAllocationPercent));
  // An empty field is flagged once Save has been tried, not while it is being retyped.
  const [triedSave, setTriedSave] = useState(false);

  const values = inputs.map(parseFloat);
  const total = values.reduce((sum, value) => sum + (Number.isNaN(value) ? 0 : value), 0);
  // Each field names its own problem; the total speaks only to the sum.
  const inRange = values.map((value) => value >= 0 && value <= 100);
  const fieldError = values.map((value, i) => !inRange[i] && (triedSave || !Number.isNaN(value)));
  const sumIs100 = Math.abs(total - 100) < 0.01;
  // A sum that is not whole shows its decimals, so 100.4 never reads as 100.
  const totalText = `${Number(total.toFixed(2))}%`;

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTriedSave(true);
    const firstBad = inRange.indexOf(false);
    if (firstBad !== -1) {
      document.getElementById(`bucket-${savedBuckets[firstBad]!.id}`)?.focus();
      toast.error('Each bucket target must be from 0 to 100%');
      return;
    }
    if (!sumIs100) {
      toast.error('Bucket targets must sum to 100%');
      return;
    }
    const done = () => {
      // What was typed while the save was on its way is still to be saved.
      setTyped((now) => (now === typed ? {} : now));
      toast.success('Bucket targets saved');
    };
    // Write only what changed, so a repeat Save is a no-op. "Saved" only once it is stored: a
    // refused write has reported itself.
    if (savedBuckets.some((b, i) => b.targetAllocationPercent !== values[i])) {
      void updateBucketTargets(savedBuckets.map((b, i) => ({ ...b, targetAllocationPercent: values[i]! }))).then((saved) => {
        if (saved) done();
      });
      return;
    }
    done();
  };

  return (
    <form onSubmit={save} data-editing={Object.keys(typed).length > 0} noValidate className="max-w-md">
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6">
          {/* One label column for every row, so the inputs line up. */}
          {/* Read-only to a role without edit:portfolio-config. */}
          <fieldset disabled={!canEdit} className="grid min-w-0 grid-cols-[max-content_auto] items-center gap-x-3 gap-y-4">
            {savedBuckets.map((bucket, i) => {
              const id = `bucket-${bucket.id}`;
              return (
                <div key={bucket.id} className="col-span-2 grid grid-cols-subgrid items-center gap-y-1">
                  <Label htmlFor={id} className="text-sm">
                    {bucket.name} (%)
                  </Label>
                  <Input
                    id={id}
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={inputs[i]}
                    onChange={(e) => setTyped((current) => ({ ...current, [bucket.id]: e.target.value }))}
                    aria-invalid={fieldError[i]}
                    aria-describedby={fieldError[i] ? `${id}-error` : undefined}
                    className="w-24"
                  />
                  {fieldError[i] && (
                    <FieldError id={`${id}-error`} className="col-span-2">
                      {FIELD_ERROR}
                    </FieldError>
                  )}
                </div>
              );
            })}
          </fieldset>
          <p
            className={`flex items-center gap-1.5 text-sm font-medium ${sumIs100 ? 'text-success' : 'text-destructive'}`}
            aria-live="polite"
          >
            {sumIs100 ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            Total: {totalText}{sumIs100 ? '' : ' (must be 100%)'}
          </p>
          {canEdit && (
            <Button type="submit" className="self-start">
              Save
            </Button>
          )}
        </CardContent>
      </Card>
    </form>
  );
}
