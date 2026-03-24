import { describe, it, expect } from 'vitest';
import {
  formatCurrencyShort,
  formatCurrency,
  formatDate,
  formatNumberWithCommas,
  parseFormattedNumber,
  stageColor,
  labelize,
  priorityColor,
} from '../format-utils';

describe('labelize', () => {
  it('converts single word', () => {
    expect(labelize('foo')).toBe('Foo');
  });

  it('converts kebab-case to Title Case', () => {
    expect(labelize('foo-bar')).toBe('Foo Bar');
  });

  it('handles multi-segment kebab', () => {
    expect(labelize('on-hold')).toBe('On Hold');
  });

  it('handles already-capitalized input', () => {
    expect(labelize('Foo-Bar')).toBe('Foo Bar');
  });
});

describe('formatCurrencyShort', () => {
  it('formats billions', () => {
    expect(formatCurrencyShort(1_500_000_000)).toBe('$1.5B');
  });

  it('formats millions', () => {
    expect(formatCurrencyShort(1_200_000)).toBe('$1.2M');
  });

  it('formats thousands', () => {
    expect(formatCurrencyShort(500_000)).toBe('$500K');
  });

  it('formats exact thousand', () => {
    expect(formatCurrencyShort(1_000)).toBe('$1K');
  });

  it('formats sub-thousand values', () => {
    expect(formatCurrencyShort(999)).toBe('$999');
  });

  it('formats zero', () => {
    expect(formatCurrencyShort(0)).toBe('$0');
  });

  it('formats negative millions', () => {
    expect(formatCurrencyShort(-2_000_000)).toBe('-$2.0M');
  });

  it('formats negative thousands', () => {
    expect(formatCurrencyShort(-5_000)).toBe('-$5K');
  });
});

describe('formatCurrency', () => {
  it('formats with dollar sign and commas', () => {
    expect(formatCurrency(1_234_567)).toBe('$1,234,567');
  });

  it('formats zero', () => {
    expect(formatCurrency(0)).toBe('$0');
  });
});

describe('formatDate', () => {
  it('formats a valid ISO date string', () => {
    // Use a date with time to avoid timezone-related day shifts
    const result = formatDate('2024-06-15T12:00:00');
    expect(result).toMatch(/Jun/);
    expect(result).toMatch(/15/);
    expect(result).toMatch(/2024/);
  });

  it('returns original string for invalid date', () => {
    expect(formatDate('not-a-date')).toBe('not-a-date');
  });
});

describe('formatNumberWithCommas', () => {
  it('formats integer', () => {
    expect(formatNumberWithCommas(1234567)).toBe('1,234,567');
  });

  it('formats number with decimals', () => {
    expect(formatNumberWithCommas(1234.56)).toBe('1,234.56');
  });

  it('handles string input', () => {
    expect(formatNumberWithCommas('1234')).toBe('1,234');
  });

  it('handles already-formatted string', () => {
    expect(formatNumberWithCommas('1,234')).toBe('1,234');
  });

  it('returns empty string for null', () => {
    expect(formatNumberWithCommas(null)).toBe('');
  });

  it('returns empty string for undefined', () => {
    expect(formatNumberWithCommas(undefined)).toBe('');
  });

  it('returns empty string for empty string', () => {
    expect(formatNumberWithCommas('')).toBe('');
  });

  it('returns empty string for non-numeric string', () => {
    expect(formatNumberWithCommas('abc')).toBe('');
  });
});

describe('parseFormattedNumber', () => {
  it('parses formatted number string', () => {
    expect(parseFormattedNumber('1,234,567')).toBe(1234567);
  });

  it('parses plain number string', () => {
    expect(parseFormattedNumber('42.5')).toBe(42.5);
  });

  it('returns 0 for empty string', () => {
    expect(parseFormattedNumber('')).toBe(0);
  });

  it('returns 0 for non-numeric string', () => {
    expect(parseFormattedNumber('abc')).toBe(0);
  });
});

describe('stageColor', () => {
  it('returns color for known stage', () => {
    expect(stageColor('ideation')).toContain('blue');
  });

  it('returns color for development stage', () => {
    expect(stageColor('development')).toContain('amber');
  });

  it('returns fallback for unknown stage', () => {
    expect(stageColor('unknown-stage')).toContain('slate');
  });
});

describe('priorityColor', () => {
  it('returns red for high priority', () => {
    expect(priorityColor('high')).toContain('red');
  });

  it('returns amber for medium priority', () => {
    expect(priorityColor('medium')).toContain('amber');
  });

  it('returns slate for low priority', () => {
    expect(priorityColor('low')).toContain('slate');
  });

  it('returns fallback for unknown priority', () => {
    expect(priorityColor('critical')).toContain('slate');
  });
});
