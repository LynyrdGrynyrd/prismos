import type { EndMarket, SustainabilityAttribute } from '../types/prism-project';

export function formatCurrencyShort(amount: number): string {
  const absolute = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (absolute >= 1_000_000_000) {
    return `${sign}$${(absolute / 1_000_000_000).toFixed(1)}B`;
  }

  if (absolute >= 1_000_000) {
    return `${sign}$${(absolute / 1_000_000).toFixed(1)}M`;
  }

  if (absolute >= 1_000) {
    return `${sign}$${(absolute / 1_000).toFixed(0)}K`;
  }

  return `${sign}$${absolute.toLocaleString()}`;
}

/** Axis tick: "$6M", "-$2M", "$1.5M", "$250K". Drops a trailing ".0" so round ticks read round. */
export function formatCurrencyTick(amount: number): string {
  const absolute = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  const [divisor, suffix] =
    absolute >= 1_000_000_000 ? [1_000_000_000, 'B']
    : absolute >= 1_000_000 ? [1_000_000, 'M']
    : absolute >= 1_000 ? [1_000, 'K']
    : [1, ''];
  return `${sign}$${Number((absolute / divisor).toFixed(1))}${suffix}`;
}

/** Resources remaining in the project's own unit: "$250K" or "120 person-days". */
export function formatResources(amount: number, unit: 'dollars' | 'person-days'): string {
  return unit === 'person-days' ? `${amount.toLocaleString()} person-days` : formatCurrencyShort(amount);
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(iso: string): string {
  const timestamp = Date.parse(iso);

  if (Number.isNaN(timestamp)) {
    return iso;
  }

  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatNumberWithCommas(value: number | string | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }

  const normalized = typeof value === 'string' ? value.replace(/,/g, '') : String(value);

  if (normalized === '' || Number.isNaN(Number.parseFloat(normalized))) {
    return '';
  }

  const [whole = '', fraction] = normalized.split('.');
  const formattedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  return fraction ? `${formattedWhole}.${fraction}` : formattedWhole;
}

export function parseFormattedNumber(value: string): number {
  return Number.parseFloat(value.replace(/,/g, '')) || 0;
}

export function stageColor(stageId: string): string {
  const colors: Record<string, string> = {
    ideation: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    feasibility: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
    development: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
    execution: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200',
    commercialization: 'bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200',
    completed: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    'on-hold': 'bg-slate-100 text-slate-800 dark:bg-slate-900 dark:text-slate-200',
    application: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200',
    cohort: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200',
    pilot: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
    scale: 'bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-200',
    graduate: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  };

  return colors[stageId] ?? 'bg-slate-100 text-slate-800 dark:bg-slate-900 dark:text-slate-200';
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function labelize(value: string): string {
  return value.split('-').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(' ');
}

export function priorityColor(priority: string): string {
  return {
    high: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
    medium: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
    low: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  }[priority] ?? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
}

export const END_MARKET_LABELS: Record<EndMarket, string> = {
  packaging: 'Packaging',
  healthcare: 'Healthcare',
  transportation: 'Transportation',
  'building-construction': 'Building & Construction',
  consumer: 'Consumer',
  'electrical-electronics': 'Electrical & Electronics',
  industrial: 'Industrial',
  energy: 'Energy',
};

export const SUSTAINABILITY_LABELS: Record<SustainabilityAttribute, string> = {
  'recycled-content': 'Recycled Content',
  'bio-based': 'Bio-Based',
  'design-for-recycling': 'Design for Recycling',
  lightweighting: 'Lightweighting',
  'energy-efficiency': 'Energy Efficiency',
  'safer-chemistry': 'Safer Chemistry',
};
