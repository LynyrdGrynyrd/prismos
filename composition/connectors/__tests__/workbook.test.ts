import { describe, expect, it } from 'vitest';
import { columnName } from '../workbook';

describe('columnName', () => {
  it.each([
    [0, 'A'],
    [25, 'Z'],
    [26, 'AA'],
    [27, 'AB'],
    [51, 'AZ'],
    [52, 'BA'],
    [701, 'ZZ'],
    [702, 'AAA'],
  ])('maps zero-based column index %i to %s', (index, expected) => {
    expect(columnName(index)).toBe(expected);
  });
});
