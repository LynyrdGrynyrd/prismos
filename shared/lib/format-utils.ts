/** What every empty value shows: a number not known yet, or one that does not apply. */
export const NO_VALUE = '—';

export function formatCurrencyShort(amount: number): string {
  const absolute = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  // From where the smaller unit would round up to "$1000K" or "$1000.0M".
  if (absolute >= 999_950_000) {
    return `${sign}$${(absolute / 1_000_000_000).toFixed(1)}B`;
  }

  if (absolute >= 999_500) {
    return `${sign}$${(absolute / 1_000_000).toFixed(1)}M`;
  }

  if (absolute >= 1_000) {
    return `${sign}$${(absolute / 1_000).toFixed(0)}K`;
  }

  return `${sign}$${absolute.toLocaleString()}`;
}

const TICK_UNITS: readonly (readonly [divisor: number, suffix: string])[] = [
  [1_000_000_000, 'B'],
  [1_000_000, 'M'],
  [1_000, 'K'],
];

/** Axis tick: "$6M", "-$2M", "$1.5M", "$250K". Drops a trailing ".0" so round ticks read round. */
export function formatCurrencyTick(amount: number): string {
  const absolute = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  const [divisor, suffix] = TICK_UNITS.find(([unit]) => absolute >= unit) ?? [1, ''];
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

const COMPACT_USD = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  // Explicit: Node's ICU and Chromium differ on the default minimum, which broke hydration.
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Compact dollars with two decimals: "$15.00M", "-$2.00M", "$1.25K". */
export function formatCurrencyCompact(amount: number): string {
  return COMPACT_USD.format(amount);
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const dayOf = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** Today in the user's time zone, as YYYY-MM-DD, the form date-only fields are stored in. */
export function todayIso(): string {
  return dayOf(new Date());
}

/** The day of a timestamp on the user's calendar, as YYYY-MM-DD; a date-only string is that day already. */
export function localDay(iso: string): string {
  return DATE_ONLY.test(iso) ? iso : dayOf(new Date(iso));
}

/** Said beside a date field whose year cannot be meant. */
export const YEAR_ERROR = 'Enter a year from 2000 to 2099';

/** Whether a typed day (YYYY-MM-DD) has a year a project can have; an empty field passes. A date field hands over "27" as the year 27, not 2027. */
export function hasLikelyYear(day: string): boolean {
  return day === '' || /^20\d{2}-/.test(day);
}

export function formatDate(iso: string): string {
  // A date-only string parses as UTC midnight, which is the day before west of UTC: read it as local.
  const timestamp = Date.parse(DATE_ONLY.test(iso) ? `${iso}T00:00:00` : iso);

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

const SIGNED_ONE_DECIMAL = new Intl.NumberFormat('en-US', {
  signDisplay: 'exceptZero',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** A difference or an impact to one decimal, with its sign: "+1.5", "-0.3", "0.0". */
export function formatSigned(value: number): string {
  return SIGNED_ONE_DECIMAL.format(value);
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function labelize(value: string): string {
  return value.split('-').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(' ');
}

/** A 0-1 fraction as a percent with at most two decimals, for an input that takes percents: 0.055 → 5.5. */
export function fractionToPercent(fraction: number): number {
  return Math.round(fraction * 10000) / 100;
}
