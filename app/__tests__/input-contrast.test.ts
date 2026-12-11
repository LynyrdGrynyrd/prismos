import { block, contrast, token } from './theme-tokens';

/**
 * U-07: a field's outline is its only boundary, so `border-input` needs 3:1 (WCAG 1.4.11)
 * on the card and on the page, in both themes. Read from app/globals.css.
 */
describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('input token, %s theme', (_name, selector) => {
  const theme = block(selector);
  const input = token(theme, 'input');

  it.each([
    ['card', token(theme, 'card')],
    ['background', token(theme, 'background')],
  ])('the outline on the %s is at least 3:1', (_surface, surface) => {
    expect(contrast(input, surface)).toBeGreaterThanOrEqual(3);
  });
});
