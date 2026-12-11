import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import type { StrategicBucket } from '@/modules/strategy/model/strategic-buckets';

interface BucketTargetsCardProps {
  buckets: StrategicBucket[];
  /** Raw text per bucket id, so a field can be cleared while typing. */
  inputs: Record<string, string>;
  onInputChange: (bucketId: string, value: string) => void;
  total: number;
  totalValid: boolean;
}

/** The bucket target fields of the portfolio settings form; the form owns their state and Save. */
export function BucketTargetsCard({ buckets, inputs, onInputChange, total, totalValid }: BucketTargetsCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Strategic Bucket Targets</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {buckets.map((bucket) => (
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
              onChange={(e) => onInputChange(bucket.id, e.target.value)}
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
      </CardContent>
    </Card>
  );
}
