import { describe, expect, it } from 'vitest';
import { RISK_ZONE_SHADE } from '@/modules/portfolio/ui/NewnessRiskMatrix';
import { block, contrast, over, token, type Rgb } from './theme-tokens';

/** A `--viz-*` mark color, written as hex. */
function mark(theme: string, name: string): Rgb {
  const hex = new RegExp(`--${name}: #([0-9a-f]{6});`).exec(theme)?.[1];
  expect(hex, `--${name}`).toBeDefined();
  return [0, 2, 4].map((i) => parseInt(hex!.slice(i, i + 2), 16) / 255) as Rgb;
}

// A mark needs 3:1 against what it sits on, and a matrix cell is the card under a tint of the text color.
describe.each([['light', ':root'], ['dark', '.dark']])('newness matrix bubbles in the %s theme', (_, selector) => {
  const theme = block(selector);
  const cell = (zone: keyof typeof RISK_ZONE_SHADE) => over(token(theme, 'foreground'), token(theme, 'card'), RISK_ZONE_SHADE[zone] / 100);

  it.each([
    ['low', 'viz-context'],
    ['medium', 'viz-context'],
    ['high', 'viz-emphasis'],
    ['very-high', 'viz-emphasis'],
  ] as const)('a bubble in the %s zone reaches 3:1', (zone, name) => {
    expect(contrast(mark(theme, name), cell(zone))).toBeGreaterThanOrEqual(3);
  });
});
