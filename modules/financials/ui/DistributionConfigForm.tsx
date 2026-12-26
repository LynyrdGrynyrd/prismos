'use client';

import { useMemo } from 'react';
import type { DistributionConfig } from '@/modules/financials/model/monte-carlo-schema';
import { Button } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';
import { AmountField, PercentField } from './saved-field';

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
// Props
// ---------------------------------------------------------------------------

export interface DistributionConfigFormProps {
  label: string;
  pointEstimate: number;
  value: DistributionConfig;
  onChange: (next: DistributionConfig) => void;
  /** Probabilities are typed as percents; the payoff in dollars. */
  unit: 'percent' | 'dollars';
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function DistributionConfigForm({
  label,
  pointEstimate,
  value,
  onChange,
  unit,
}: DistributionConfigFormProps) {
  // Stable ID prefix derived from the label prop (e.g. "pc-commercial-success")
  const idSlug = useMemo(
    () => label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
    [label],
  );

  /** A triangle over these bounds, its peak kept inside them. */
  const triangle = (min: number, max: number): DistributionConfig => ({
    type: 'triangular',
    min,
    max,
    mode: Math.max(min, Math.min(max, value.mode ?? pointEstimate)),
  });
  const withBounds = (min: number, max: number): DistributionConfig =>
    value.type === 'triangular' ? triangle(min, max) : { type: 'uniform', min, max };

  const handleMin = (min: number) => {
    onChange(withBounds(min, Math.max(min, value.max)));
  };

  const handleMax = (max: number) => {
    onChange(withBounds(Math.min(value.min, max), max));
  };

  const handleMode = (mode: number) => {
    onChange({ ...value, mode });
  };

  const field = (key: string, name: string, stored: number, save: (next: number) => void, min?: number, max?: number) => {
    const id = `${idSlug}-${key}`;
    const bounds = min === undefined || max === undefined ? {} : { min, max };
    const className = 'h-8 px-2 tabular-nums md:text-xs';
    return (
      <div className="flex flex-col gap-1">
        <Label htmlFor={id} className="text-xs">{name} {unit === 'percent' ? '(%)' : '($)'}</Label>
        <div>
          {unit === 'percent' ? (
            <PercentField id={id} value={stored} onSave={save} className={className} {...bounds} />
          ) : (
            <AmountField id={id} value={stored} onSave={(amount) => amount !== null && save(amount)} required className={className} {...bounds} />
          )}
        </div>
      </div>
    );
  };

  return (
    <div role="group" aria-label={label} className="@container flex flex-col gap-3 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <DistributionPreview config={value} />
      </div>

      {/* Type toggle */}
      <div className="flex gap-1">
        <Button
          type="button"
          variant={value.type === 'triangular' ? 'default' : 'outline'}
          aria-pressed={value.type === 'triangular'}
          size="sm"
          className="h-7 px-2 text-xs"
          onClick={() => onChange(triangle(value.min, value.max))}
        >
          Triangular
        </Button>
        <Button
          type="button"
          variant={value.type === 'uniform' ? 'default' : 'outline'}
          aria-pressed={value.type === 'uniform'}
          size="sm"
          className="h-7 px-2 text-xs"
          onClick={() => onChange({ type: 'uniform', min: value.min, max: value.max })}
        >
          Uniform
        </Button>
      </div>

      {/* A payoff in dollars is too long for three columns on a phone. */}
      <div className={`grid items-end gap-2 ${unit === 'percent' ? 'grid-cols-3' : '@2xs:grid-cols-3'}`}>
        {field('min', 'Lowest', value.min, handleMin)}
        {value.type === 'triangular' && field('mode', 'Most likely', value.mode ?? pointEstimate, handleMode, value.min, value.max)}
        {field('max', 'Highest', value.max, handleMax)}
      </div>
    </div>
  );
}
