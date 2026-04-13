'use client';

export const APP_VERSION = '0.1.0';

export const tabLabels = [
  ['portfolio', 'Portfolio'],
  ['data', 'Data Management'],
  ['display', 'Display'],
  ['about', 'About'],
] as const;

export function psModelLabel(type: string): string {
  if (type === 'lookup') return 'Lookup Table (16 points)';
  if (type === 'linear') return 'Linear';
  return 'Logistic';
}
