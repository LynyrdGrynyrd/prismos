import { Button } from '@/shared/ui/button';
import { formatCurrencyShort, NO_VALUE } from '@/shared/lib/format-utils';

function ecvTone(ecv: number | null): string {
  if (ecv === null) return 'text-muted-foreground';
  return ecv >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400';
}

/** An ECV calculator's result: the value, colored by its sign, beside the calculator's Copy Values button. */
export function EcvResult({ label, ecv, onCopy }: { label: string; ecv: number | null; onCopy: () => void }) {
  return (
    <div className="flex items-center justify-between rounded-lg border px-5 py-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        {/* Announced as it changes with an input (C-32). */}
        <output aria-live="polite" className={`mt-1 block text-3xl font-bold tabular-nums ${ecvTone(ecv)}`}>
          {ecv === null ? NO_VALUE : formatCurrencyShort(ecv)}
        </output>
      </div>
      <Button variant="outline" size="sm" className="print:hidden" onClick={onCopy}>
        Copy Values
      </Button>
    </div>
  );
}
