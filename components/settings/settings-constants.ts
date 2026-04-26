'use client';

export const APP_VERSION = '0.1.0';

export const tabLabels = [
  ['portfolio', 'Portfolio'],
  ['data', 'Data Management'],
  ['display', 'Display'],
  ['recalibration', 'PRISM Recalibration'],
  ['about', 'About'],
] as const;

export function psModelLabel(type: string): string {
  if (type === 'lookup') return 'Lookup Table (11 points + 2 anchors)';
  if (type === 'linear') return 'Linear';
  return 'Logistic';
}
