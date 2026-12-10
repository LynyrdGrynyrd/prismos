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

/** Tab stops (tabIndex >= 0) with no accessible name, as Chromium computes it. */
export async function unnamedTabStops(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const unnamed = [];
  for (const node of nodes) {
    const focusable = node.properties?.some((p) => p.name === 'focusable' && p.value.value === true);
    if (node.ignored || !focusable || node.backendDOMNodeId === undefined || String(node.name?.value ?? '').trim()) continue;
    const { object } = await cdp.send('DOM.resolveNode', { backendNodeId: node.backendDOMNodeId });
    if (object.objectId === undefined) continue;
    const { result } = await cdp.send('Runtime.callFunctionOn', {
      objectId: object.objectId,
      functionDeclaration: 'function () { return this.tabIndex >= 0 ? this.outerHTML.slice(0, 120) : null; }',
      returnByValue: true,
    });
    if (result.value) unnamed.push(`${String(node.role?.value)}: ${String(result.value)}`);
  }
  await cdp.detach();
  return unnamed;
}
