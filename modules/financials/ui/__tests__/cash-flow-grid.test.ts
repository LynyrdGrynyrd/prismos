import { describe, expect, it } from 'vitest';
import { cellsBelow, gridRows, nextYear, parsePastedAmounts, withAmount } from '../cash-flow-grid';

const FIRST_FIVE = [1, 2, 3, 4, 5];

describe('gridRows', () => {
  it('has years 1 to 5 from the start, and every stored year in order', () => {
    expect(gridRows([], FIRST_FIVE).map((row) => [row.year, row.amount])).toEqual(FIRST_FIVE.map((year) => [year, null]));
    expect(gridRows([{ year: 7, amount: 70 }, { year: 0, amount: -5 }, { year: 2, amount: 20 }], FIRST_FIVE).map((row) => [row.year, row.amount])).toEqual([
      [0, -5], [1, null], [2, 20], [3, null], [4, null], [5, null], [7, 70],
    ]);
  });

  it('keeps both rows of a year stored twice', () => {
    expect(gridRows([{ year: 3, amount: 30 }, { year: 3, amount: 1 }], [])).toEqual([
      { year: 3, nth: 0, amount: 30 },
      { year: 3, nth: 1, amount: 1 },
    ]);
  });
});

describe('withAmount', () => {
  const stored = [{ year: 3, amount: 30 }, { year: 1, amount: 10 }, { year: 3, amount: 1 }];

  it('changes, adds and takes out one cell', () => {
    expect(withAmount(stored, { year: 1, nth: 0 }, 11)).toEqual([{ year: 3, amount: 30 }, { year: 1, amount: 11 }, { year: 3, amount: 1 }]);
    expect(withAmount(stored, { year: 2, nth: 0 }, 20)).toEqual([...stored, { year: 2, amount: 20 }]);
    expect(withAmount(stored, { year: 3, nth: 1 }, null)).toEqual([{ year: 3, amount: 30 }, { year: 1, amount: 10 }]);
  });

  it('stores nothing for an empty cell, and a typed 0 as 0', () => {
    expect(withAmount(stored, { year: 5, nth: 0 }, null)).toEqual(stored);
    expect(withAmount([], { year: 5, nth: 0 }, 0)).toEqual([{ year: 5, amount: 0 }]);
  });
});

describe('nextYear', () => {
  it('fills the first gap, then goes on, and stops at 50', () => {
    expect(nextYear(gridRows([], [0, 1, 2, 4]))).toBe(3);
    expect(nextYear(gridRows([], FIRST_FIVE))).toBe(6);
    expect(nextYear(gridRows([], Array.from({ length: 50 }, (_, i) => i + 1)))).toBeNull();
  });
});

describe('cellsBelow', () => {
  it('takes the rows from the focused one down, then new years', () => {
    expect(cellsBelow(gridRows([], [1, 2, 4]), 1, 4).map(({ year }) => year)).toEqual([2, 4, 5, 6]);
  });

  it('stops at year 50', () => {
    expect(cellsBelow(gridRows([], [49]), 0, 5).map(({ year }) => year)).toEqual([49, 50]);
  });
});

describe('parsePastedAmounts', () => {
  it.each([
    ['a column, as Excel copies it', '1,200,000\r\n2800000\r\n$3,900,000\r\n', [1_200_000, 2_800_000, 3_900_000]],
    ['a row', '100\t200\t300', [100, 200, 300]],
    ['losses, blanks and accounting zeros', '(1,200)\n\n-5.5\n$ -\n10', [-1200, null, -5.5, null, 10]],
    ['one number', '500', [500]],
  ])('reads %s', (_name, text, amounts) => {
    expect(parsePastedAmounts(text)).toEqual(amounts);
  });

  it.each([
    ['a heading over the numbers', 'Cash flow\n100\n200'],
    ['two columns', '1\t100\n2\t200'],
    ['a number past what can be stored', '100\n1e999'],
  ])('refuses %s', (_name, text) => {
    expect(parsePastedAmounts(text)).toBeNull();
  });
});
