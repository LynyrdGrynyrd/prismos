import fs from 'node:fs';
import path from 'node:path';

import type { Page } from '@playwright/test';

const AXE = fs.readFileSync(path.join(process.cwd(), 'node_modules/axe-core/axe.min.js'), 'utf8');

declare global {
  interface Window {
    axe: typeof import('axe-core');
  }
}

/** The elements inside `selector` that fail axe's color-contrast rule (WCAG AA). */
export async function contrastViolations(page: Page, selector: string) {
  await page.evaluate(AXE);
  return page.evaluate(async (context) => {
    const { violations } = await window.axe.run(context, { runOnly: ['color-contrast'] });
    return violations.flatMap((violation) => violation.nodes.map((node) => node.target.join(' ')));
  }, selector);
}
