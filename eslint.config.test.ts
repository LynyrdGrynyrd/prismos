// @vitest-environment node
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Proves each house rule in eslint.config.mjs fires, and that its exceptions hold.
const eslint = new ESLint({ cwd: __dirname });

async function ruleIds(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result!.messages.map((message) => message.ruleId ?? message.message);
}

describe('house lint rules', () => {
  it('bans `as any`', async () => {
    expect(await ruleIds('export const x = (1 as any);\n', 'modules/financials/model/example.ts')).toContain('@typescript-eslint/no-explicit-any');
  });

  it('bans @ts-ignore everywhere, and @ts-expect-error outside tests', async () => {
    const ignore = '// @ts-ignore\nexport const x: number = 1;\n';
    const expectError = '// @ts-expect-error -- checking invalid input\nexport const x: number = 1;\n';

    expect(await ruleIds(ignore, 'modules/financials/model/__tests__/example.test.ts')).toContain('@typescript-eslint/ban-ts-comment');
    expect(await ruleIds(expectError, 'modules/financials/model/example.ts')).toContain('@typescript-eslint/ban-ts-comment');
    expect(await ruleIds(expectError, 'modules/financials/model/__tests__/example.test.ts')).not.toContain('@typescript-eslint/ban-ts-comment');
  });

  it('bans sliders: the Slider element, range inputs and the Radix slider', async () => {
    const element = 'export const A = () => <Slider />;\n';
    const range = 'export const B = () => <input type="range" />;\n';
    const radix = "import * as SliderPrimitive from '@radix-ui/react-slider';\nexport { SliderPrimitive };\n";

    expect(await ruleIds(element, 'modules/prism/ui/example.tsx')).toContain('no-restricted-syntax');
    expect(await ruleIds(range, 'modules/prism/ui/example.tsx')).toContain('no-restricted-syntax');
    expect(await ruleIds(radix, 'modules/prism/ui/example.tsx')).toContain('no-restricted-imports');
  });

  it('bans the deprecated Ps coefficients', async () => {
    expect(await ruleIds('export const ps = (x: number) => 1.29 * x - 27.61;\n', 'modules/prism/model/example.ts')).toEqual([
      'no-restricted-syntax',
      'no-restricted-syntax',
    ]);
  });

  it('bans packages whose license or tooling conflicts', async () => {
    expect(await ruleIds("import Shepherd from 'shepherd.js';\nexport { Shepherd };\n", 'modules/onboarding/ui/example.tsx')).toContain(
      'no-restricted-imports',
    );
  });

  it('keeps models free of state, UI and composition imports', async () => {
    const code = "import { getDAL } from '@/composition/store/dal-provider';\nexport { getDAL };\n";

    expect(await ruleIds(code, 'modules/financials/model/example.ts')).toContain('no-restricted-imports');
    expect(await ruleIds(code, 'composition/data/shared-data-client.ts')).not.toContain('no-restricted-imports');
  });

  it('keeps slices off localStorage, except the two per-browser ones', async () => {
    const code = "export const read = () => window.localStorage.getItem('k') ?? localStorage.getItem('k');\n";

    expect(await ruleIds(code, 'modules/projects/state/example-slice.ts')).toEqual(['no-restricted-properties', 'no-restricted-globals']);
    expect(await ruleIds(code, 'composition/store/settings-slice.ts')).toEqual([]);
  });
});
