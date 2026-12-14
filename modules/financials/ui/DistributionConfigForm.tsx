'use client';

import { useId, useMemo, useState } from 'react';
import type { DistributionConfig } from '@/modules/financials/model/monte-carlo-schema';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';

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

/**
 * A probability field (B-26). It shows the value to 4 decimals, so 0.5499999999999999 reads 0.55.
 * What is typed stays as typed; only a number from 0 to 1 reaches `onValue`, and anything else says
 * so here instead of being clamped into this field and its neighbours.
 */
function ProbabilityInput({ id, label, value, onValue }: { id: string; label: string; value: number; onValue: (v: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const errorId = useId();
  const parsed = typed === null || typed.trim() === '' ? Number.NaN : Number(typed);
  const invalid = typed !== null && !(parsed >= 0 && parsed <= 1);
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <Input
        id={id}
        type="number"
        min={0}
        max={1}
        step={0.01}
        value={typed ?? String(Math.round(value * 1e4) / 1e4)}
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
        onChange={(e) => {
          setTyped(e.target.value);
          const next = e.target.value.trim() === '' ? Number.NaN : Number(e.target.value);
          if (next >= 0 && next <= 1) onValue(next);
        }}
        onBlur={() => {
          if (!invalid) setTyped(null);
        }}
        className="h-7 text-xs tabular-nums"
      />
      {invalid && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          Enter 0 to 1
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
        <ProbabilityInput id={`${idSlug}-min`} label="Min" value={value.min} onValue={handleMin} />
        {value.type === 'triangular' && (
          <ProbabilityInput id={`${idSlug}-mode`} label="Mode" value={value.mode ?? pointEstimate} onValue={handleMode} />
        )}
        <ProbabilityInput id={`${idSlug}-max`} label="Max" value={value.max} onValue={handleMax} />
      </div>
    </div>
  );
}
