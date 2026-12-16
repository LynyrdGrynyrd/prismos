import { block, contrast, over, token } from './theme-tokens';

/**
 * WCAG 2.x contrast of the success, warning, info and conditional (Conditional Go) state tokens,
 * and the accent-ink text token, read from app/globals.css.
 * Danger is the destructive token (destructive-contrast.test.ts).
 * Text: `text-<tone>` on the card, the page, muted rows and the `/5` and `/10` tints that pills and callouts use.
 * Fill: `text-<tone>-foreground` on `bg-<tone>` and on its `/90` hover.
 */
describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('state tones, %s theme', (_name, selector) => {
  const theme = block(selector);
  const card = token(theme, 'card');
  const background = token(theme, 'background');
  const muted = token(theme, 'muted');

  describe.each(['success', 'warning', 'info', 'conditional'])('%s', (tone) => {
    const color = token(theme, tone);
    const foreground = token(theme, `${tone}-foreground`);

    it.each([
      ['card', card],
      ['background', background],
      ['5% tint', over(color, card, 0.05)],
      ['10% tint', over(color, card, 0.1)],
      ['muted', muted],
      ['10% tint on muted', over(color, muted, 0.1)],
    ])('text on %s is at least 4.5:1', (_surface, surface) => {
      expect(contrast(color, surface)).toBeGreaterThanOrEqual(4.5);
    });

    it.each([
      ['fill', color],
      ['90% hover', over(color, card, 0.9)],
    ])('foreground on the %s is at least 4.5:1', (_state, fill) => {
      expect(contrast(foreground, fill)).toBeGreaterThanOrEqual(4.5);
    });
  });

  // The amber accent as text (category badges, the AI rater icon): amber-500 itself is not AA on white.
  it.each([
    ['card', card],
    ['background', background],
    ['muted', muted],
  ])('accent-ink on %s is at least 4.5:1', (_surface, surface) => {
    expect(contrast(token(theme, 'accent-ink'), surface)).toBeGreaterThanOrEqual(4.5);
  });
});
