'use client';

import { useMemo } from 'react';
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
  const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
  const parseP = (v: string) => clamp01(parseFloat(v) || 0);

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

  const handleMin = (v: string) => {
    const min = parseP(v);
    const max = Math.max(min, value.max);
    const mode = value.type === 'triangular'
      ? Math.max(min, Math.min(max, value.mode ?? pointEstimate))
      : undefined;
    onChange({ ...value, min, max, ...(value.type === 'triangular' ? { mode } : {}) });
  };

  const handleMax = (v: string) => {
    const max = parseP(v);
    const min = Math.min(value.min, max);
    const mode = value.type === 'triangular'
      ? Math.max(min, Math.min(max, value.mode ?? pointEstimate))
      : undefined;
    onChange({ ...value, min, max, ...(value.type === 'triangular' ? { mode } : {}) });
  };

  const handleMode = (v: string) => {
    const mode = clamp01(parseFloat(v) || 0);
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
        <div className="space-y-1">
          <Label htmlFor={`${idSlug}-min`} className="text-xs">Min</Label>
          <Input
            id={`${idSlug}-min`}
            type="number"
            min={0}
            max={1}
            step={0.01}
            value={value.min}
            onChange={(e) => handleMin(e.target.value)}
            className="h-7 text-xs tabular-nums"
          />
        </div>
        {value.type === 'triangular' && (
          <div className="space-y-1">
            <Label htmlFor={`${idSlug}-mode`} className="text-xs">Mode</Label>
            <Input
              id={`${idSlug}-mode`}
              type="number"
              min={0}
              max={1}
              step={0.01}
              value={value.mode ?? pointEstimate}
              onChange={(e) => handleMode(e.target.value)}
              className="h-7 text-xs tabular-nums"
            />
          </div>
        )}
        <div className="space-y-1">
          <Label htmlFor={`${idSlug}-max`} className="text-xs">Max</Label>
          <Input
            id={`${idSlug}-max`}
            type="number"
            min={0}
            max={1}
            step={0.01}
            value={value.max}
            onChange={(e) => handleMax(e.target.value)}
            className="h-7 text-xs tabular-nums"
          />
        </div>
      </div>
    </div>
  );
}
