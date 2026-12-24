import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(__dirname, '..', 'globals.css'), 'utf8');
const start = css.indexOf('@media (forced-colors: active)');
const block = css.slice(start, css.indexOf('\n}\n', start));

describe('high contrast', () => {
  it('gives every chart color a system color, so SVG marks show on any palette', () => {
    const tokens = [...new Set(css.match(/--viz-[a-z]+(?=:)/g))];
    expect(tokens.length).toBeGreaterThan(8);
    expect(tokens.filter((token) => !new RegExp(`${token}: [^;]*(CanvasText|Highlight)`).test(block))).toEqual([]);
  });

  it('opts out marks only, never a wrapper: the opt-out is inherited', () => {
    // The sidebar's wrapper has a style attribute with "width" in it, and once took the whole page along.
    for (const rule of block.matchAll(/([^{}]+)\{[^{}]*forced-color-adjust: none/g)) {
      const selector = rule[1]!.replace(/\/\*[\s\S]*?\*\//g, '');
      if (selector.includes('[style')) expect(selector).toContain(':empty');
    }
  });
});
