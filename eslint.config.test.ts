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

  it('reads the auth flag only through isAuthEnabled(), and zod only through shared/lib/zod', async () => {
    expect(await ruleIds('export const on = !!process.env.NEXT_PUBLIC_AUTH_ENABLED;\n', 'composition/shell/example.tsx')).toContain('no-restricted-syntax');
    expect(await ruleIds("import { z } from 'zod';\nexport const s = z.string();\n", 'modules/prism/model/example.ts')).toContain('no-restricted-imports');
    expect(await ruleIds("import * as z from '@/shared/lib/zod';\nexport const s = z.string();\n", 'modules/prism/model/example.ts')).toEqual([]);
  });

  it('keeps models free of state, UI and composition imports', async () => {
    const code = "import { getDAL } from '@/composition/store/dal-provider';\nexport { getDAL };\n";

    expect(await ruleIds(code, 'modules/financials/model/example.ts')).toContain('no-restricted-imports');
    expect(await ruleIds(code, 'composition/data/replace-all.ts')).not.toContain('no-restricted-imports');
  });

  it('keeps what writes to the database out of the MCP server over a file', async () => {
    for (const from of ['@/composition/public-api/write-tools', '../public-api/write-tools', '@/db/client', '@/composition/data/dal-server']) {
      expect(await ruleIds(`export * from '${from}';\n`, 'composition/mcp/example.ts'), from).toContain('no-restricted-imports');
    }
    expect(await ruleIds("export { importFromJson } from '@/composition/data/import-export';\n", 'composition/mcp/example.ts')).toEqual([]);
  });

  it('keeps slices off localStorage, except the per-browser UI settings', async () => {
    const code = "export const read = () => window.localStorage.getItem('k') ?? localStorage.getItem('k');\n";

    expect(await ruleIds(code, 'modules/projects/state/example-slice.ts')).toEqual(['no-restricted-properties', 'no-restricted-globals']);
    expect(await ruleIds(code, 'composition/store/settings-slice.ts')).toEqual([]);
    expect(await ruleIds(code, 'modules/portfolio/state/prism-portfolio-slice.ts')).toEqual(['no-restricted-properties', 'no-restricted-globals']);
  });
});

describe('module rules (ADR 0001)', () => {
  const imports = (spec: string, typeOnly = false) => `import ${typeOnly ? 'type ' : ''}{ x } from '${spec}';\nexport { x };\n`;
  const fires = async (spec: string, file: string, typeOnly = false) =>
    (await ruleIds(imports(spec, typeOnly), file)).includes('no-restricted-imports');

  it("reaches another module's model or state only through its index", async () => {
    expect(await fires('@/modules/prism/model/ps-model', 'modules/portfolio/ui/example.tsx')).toBe(true);
    expect(await fires('@/modules/projects/state/prism-project-write', 'modules/gates/state/example-slice.ts')).toBe(true);
    expect(await fires('@/modules/prism/model', 'modules/portfolio/ui/example.tsx')).toBe(false);
    expect(await fires('@/modules/portfolio/model/prism-portfolio', 'modules/portfolio/ui/example.tsx')).toBe(false);
    expect(await fires('@/modules/gates/ui/GateReviewForm', 'modules/projects/ui/example.tsx')).toBe(false);
  });

  it('lets a model import only the models above it, and nothing impure', async () => {
    expect(await fires('@/modules/portfolio/model', 'modules/financials/model/example.ts')).toBe(true);
    expect(await fires('@/modules/financials/model', 'modules/projects/model/example.ts')).toBe(false);
    expect(await fires('@/modules/projects/state', 'modules/prism/model/example.ts')).toBe(true);
    expect(await fires('@/shared/ui/button', 'modules/prism/model/example.ts')).toBe(true);
    // strategy is third: after projects, before prism and portfolio.
    expect(await fires('@/modules/prism/model', 'modules/strategy/model/example.ts')).toBe(true);
    expect(await fires('@/modules/strategy/model', 'modules/projects/model/example.ts')).toBe(true);
    expect(await fires('@/modules/projects/model', 'modules/strategy/model/example.ts')).toBe(false);
    expect(await fires('@/modules/strategy/model', 'modules/portfolio/model/example.ts')).toBe(false);
  });

  it('keeps composition out of modules, except the store hook, the store and DAL types, and getDAL', async () => {
    expect(await fires('@/composition/data/import-export', 'modules/projects/ui/example.tsx')).toBe(true);
    expect(await fires('@/composition/store', 'modules/projects/ui/example.tsx')).toBe(false);
    expect(await fires('@/composition/store', 'modules/projects/state/example-slice.ts')).toBe(true);
    expect(await fires('@/composition/store', 'modules/projects/state/example-slice.ts', true)).toBe(false);
    expect(await fires('@/composition/data/dal', 'modules/projects/state/example-slice.ts', true)).toBe(false);
    expect(await fires('@/composition/store/dal-provider', 'modules/projects/state/example-slice.ts')).toBe(false);
    expect(await fires('@/composition/demo/demo-sets', 'modules/projects/state/example-slice.ts')).toBe(true);
  });

  it('allows ../ only in tests, and keeps shared/ and platform/ below the modules', async () => {
    expect(await fires('../model/example', 'modules/projects/ui/example.tsx')).toBe(true);
    expect(await fires('../example', 'modules/projects/ui/__tests__/example.test.tsx')).toBe(false);
    expect(await fires('@/modules/projects/model', 'shared/components/example.tsx')).toBe(true);
    expect(await fires('@/composition/store', 'platform/auth/example.ts')).toBe(true);
    expect(await fires('@/db/client', 'platform/auth/example.ts')).toBe(false);
  });

  it('requires app/ and feature composition/ folders to import module models and state through index.ts', async () => {
    expect(await fires('@/modules/projects/model/prism-project', 'app/foo/page.tsx')).toBe(true);
    expect(await fires('@/modules/projects/model', 'app/foo/page.tsx')).toBe(false);
    expect(await fires('@/modules/projects/model/prism-project', 'composition/settings/foo.tsx')).toBe(true);
    expect(await fires('@/modules/projects/model', 'composition/settings/foo.tsx')).toBe(false);
    expect(await fires('@/modules/projects/model/prism-project', 'composition/data/ui/foo.tsx')).toBe(true);
  });
});
