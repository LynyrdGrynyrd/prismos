import { expect, it } from 'vitest';
import { linesOf } from '../lines';

it('reads a list one entry to a line, without blanks', () => {
  expect(linesOf('  Margin target met \n\n Team in place\r\n')).toEqual(['Margin target met', 'Team in place']);
  expect(linesOf(' \n')).toEqual([]);
});
