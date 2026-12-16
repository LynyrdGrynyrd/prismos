'use client';

import { useId, useMemo, useState } from 'react';
import type { DistributionConfig } from '@/modules/financials/model/monte-carlo-schema';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { fractionToPercent } from '@/shared/lib/format-utils';

// ---------------------------------------------------------------------------
// Mini distribution SVG preview (60x30)
// ---------------------------------------------------------------------------

function DistributionPreview({ config }: { config: DistributionConfig }) {
  const W = 60;
  const H = 30;
  const PAD = 4;
  const innerW = W - PAD * 2;

  const toX = (v: number) => PAD + (v - config.min) / Math.max(config.max - config.min, 0.001) * innerW;

  if (config.type === 'uniform') {
    const x1 = toX(config.min);
    const x2 = toX(config.max);
    const topY = 6;
    const botY = H - 4;
    return (
      <svg width={W} height={H} aria-hidden="true" className="shrink-0">
        <rect x={x1} y={topY} width={x2 - x1} height={botY - topY} fill="var(--viz-emphasis)" fillOpacity={0.35} stroke="var(--viz-emphasis)" strokeWidth={1} />
      </svg>
    );
  }

  // triangular
  const mode = config.mode ?? (config.min + config.max) / 2;
  const leftX = toX(config.min);
  const peakX = toX(mode);
  const rightX = toX(config.max);
  const apexY = 4;
  const baseY = H - 4;
  const points = `${leftX},${baseY} ${peakX},${apexY} ${rightX},${baseY}`;

  return (
    <svg width={W} height={H} aria-hidden="true" className="shrink-0">
      <polygon points={points} fill="var(--viz-emphasis)" fillOpacity={0.35} stroke="var(--viz-emphasis)" strokeWidth={1} />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Probability input
// ---------------------------------------------------------------------------

/** A stored fraction as the percent the field shows, without float noise (0.5499999999999999 shows 55). */

/**
 * A probability field typed as a percent (B-26; owner, 2026-12-15). What is typed stays as typed
 * until the field is left: then a percent from `lo` to `hi` (fractions, 0 to 1 by default) reaches
 * `onValue` as a fraction, and anything else says so here instead of being clamped into this field
 * and its neighbours. Taking keystrokes as they come would move the bounds on the way to "50" at "5".
 */
function ProbabilityInput({ id, label, value, onValue, lo = 0, hi = 1 }: {
  id: string;
  label: string;
  value: number;
  onValue: (v: number) => void;
  lo?: number;
  hi?: number;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const errorId = useId();
  const inRange = (text: string) => {
    const percent = text.trim() === '' ? Number.NaN : Number(text);
    return percent >= fractionToPercent(lo) && percent <= fractionToPercent(hi);
  };
  const invalid = typed !== null && !inRange(typed);
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <Input
        id={id}
        type="number"
        min={fractionToPercent(lo)}
        max={fractionToPercent(hi)}
        step="any"
        value={typed ?? String(fractionToPercent(value))}
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
        onChange={(e) => setTyped(e.target.value)}
        onBlur={() => {
          if (typed === null || invalid) return;
          onValue(Number(typed) / 100);
          setTyped(null);
        }}
        className="h-7 text-xs tabular-nums"
      />
      {invalid && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          Enter {fractionToPercent(lo)} to {fractionToPercent(hi)}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface DistributionConfigFormProps {
  label: string;
  pointEstimate: number;
  value: DistributionConfig;
  onChange: (next: DistributionConfig) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function DistributionConfigForm({
  label,
  pointEstimate,
  value,
  onChange,
}: DistributionConfigFormProps) {
  // Stable ID prefix derived from the label prop (e.g. "pc-commercial-success")
  const idSlug = useMemo(
    () => label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
    [label],
  );

  const handleType = (t: 'triangular' | 'uniform') => {
    if (t === 'uniform') {
      onChange({ type: 'uniform', min: value.min, max: value.max });
    } else {
      onChange({ ...value, type: 'triangular', mode: value.mode ?? pointEstimate });
    }
  };

  /** The distribution with new bounds; a triangular mode is kept inside them. */
  const withBounds = (min: number, max: number): DistributionConfig =>
    value.type === 'triangular'
      ? { type: 'triangular', min, max, mode: Math.max(min, Math.min(max, value.mode ?? pointEstimate)) }
      : { type: 'uniform', min, max };

  const handleMin = (min: number) => {
    onChange(withBounds(min, Math.max(min, value.max)));
  };

  const handleMax = (max: number) => {
    onChange(withBounds(Math.min(value.min, max), max));
  };

  const handleMode = (mode: number) => {
    onChange({ ...value, mode });
  };

  return (
    <div className="rounded-lg border p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <DistributionPreview config={value} />
      </div>

      {/* Type toggle */}
      <div className="flex gap-1">
        <Button
          variant={value.type === 'triangular' ? 'default' : 'outline'}
          size="sm"
          className="h-7 px-2 text-xs"
          onClick={() => handleType('triangular')}
        >
          Triangular
        </Button>
        <Button
          variant={value.type === 'uniform' ? 'default' : 'outline'}
          size="sm"
          className="h-7 px-2 text-xs"
          onClick={() => handleType('uniform')}
        >
          Uniform
        </Button>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-3 gap-2">
        <ProbabilityInput id={`${idSlug}-min`} label="Min (%)" value={value.min} onValue={handleMin} />
        {value.type === 'triangular' && (
          <ProbabilityInput
            id={`${idSlug}-mode`}
            label="Mode (%)"
            value={value.mode ?? pointEstimate}
            onValue={handleMode}
            lo={value.min}
            hi={value.max}
          />
        )}
        <ProbabilityInput id={`${idSlug}-max`} label="Max (%)" value={value.max} onValue={handleMax} />
      </div>
    </div>
  );
}
