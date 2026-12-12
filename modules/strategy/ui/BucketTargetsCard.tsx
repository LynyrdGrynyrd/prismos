'use client';

import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';

/** The strategic bucket targets, which must sum to 100%, with their own Save (S-06). */
export function BucketTargetsCard() {
  const savedBuckets = useStore((s) => s.portfolioSettings.strategicBuckets);
  const updateBucketTargets = useStore((s) => s.updateBucketTargets);
  // Raw text per bucket, so a field can be cleared while typing; parsed on Save.
  const [inputs, setInputs] = useState<Record<string, string>>(() =>
    Object.fromEntries(savedBuckets.map((b) => [b.id, String(b.targetAllocationPercent)])),
  );

  const values = savedBuckets.map((b) => parseFloat(inputs[b.id] ?? ''));
  const total = values.reduce((sum, value) => sum + (Number.isNaN(value) ? 0 : value), 0);
  const totalValid = values.every((value) => value >= 0 && value <= 100) && Math.abs(total - 100) < 0.01;

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!totalValid) {
      toast.error('Bucket targets must sum to 100%');
      return;
    }
    // Write only what changed, so a repeat Save is a no-op.
    if (savedBuckets.some((b, i) => b.targetAllocationPercent !== values[i])) {
      updateBucketTargets(savedBuckets.map((b, i) => ({ ...b, targetAllocationPercent: values[i]! })));
    }
    toast.success('Bucket targets saved');
  };

  return (
    <form onSubmit={save} noValidate className="max-w-md">
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6">
          {savedBuckets.map((bucket) => (
            <div key={bucket.id} className="flex items-center gap-3">
              <Label htmlFor={`bucket-${bucket.id}`} className="min-w-[140px] text-sm">
                {bucket.name} (%)
              </Label>
              <Input
                id={`bucket-${bucket.id}`}
                type="number"
                min={0}
                max={100}
                step={1}
                value={inputs[bucket.id]}
                onChange={(e) => setInputs((current) => ({ ...current, [bucket.id]: e.target.value }))}
                className="w-24"
              />
            </div>
          ))}
          <p
            className={`flex items-center gap-1.5 text-sm font-medium ${totalValid ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}
            aria-live="polite"
          >
            {totalValid ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            Total: {total.toFixed(0)}%{totalValid ? '' : ' (must be 100%)'}
          </p>
          <Button type="submit" className="self-start">
            Save
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
