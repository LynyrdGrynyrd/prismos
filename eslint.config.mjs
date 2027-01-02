import { defineConfig } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import { MODULES } from './scripts/module-order.mjs';

// House rules from AGENTS.md, enforced. eslint.config.test.ts proves each one fires.
const NO_SLIDERS = 'No sliders for 1-10 judgments: use a discrete button group (AGENTS.md, report 13).';
const OLD_PS = 'Deprecated Ps coefficient (1.29 / -27.61): use DEFAULT_PS_MODEL from modules/prism/model/ps-model.ts.';

const bannedPackages = [
  { name: 'shepherd.js', message: 'AGPL, incompatible with MIT: use driver.js (docs/architecture/dependency-audit.md).' },
  { name: 'glpk.js', message: 'GPL-3.0, incompatible with MIT: use yalps (docs/architecture/dependency-audit.md).' },
  { name: 'jest-axe', message: 'The project runs Vitest: use vitest-axe.' },
  { name: '@radix-ui/react-slider', message: NO_SLIDERS },
  { name: 'zod', message: "Write `import * as z from '@/shared/lib/zod'`: it turns off Zod's eval probe, which the CSP reports, before any schema is built." },
];

// Module rules from ADR 0001 (docs/architecture/adr-0001-modular-monolith.md). A block replaces the
// rule's options for its files, so each one repeats the banned packages.
const restrictImports = (patterns) => ({ 'no-restricted-imports': ['error', { paths: bannedPackages, patterns }] });
const UP = { regex: '^\\.\\./', message: 'Leave the folder with an @/ path (ADR 0001).' };
const APP_DB = { regex: '^@/(app|db)(/|$)', message: 'A module may not import app/ or db/ (ADR 0001).' };
const deepInto = (m) => ({
  regex: `^@/modules/(?!${m}/)[^/]+/(model|state)/`,
  message: "Import another module's model or state through its index.ts (ADR 0001).",
});

const moduleBlocks = MODULES.flatMap((m, i) => {
  const later = MODULES.slice(i + 1);
  const layer = (name) => ({ files: [`modules/${m}/${name}/**/*.{ts,tsx}`], ignores: ['**/__tests__/**'] });
  return [
    {
      ...layer('model'),
      rules: restrictImports([
        deepInto(m),
        UP,
        APP_DB,
        { regex: '^@/(composition|shared/ui|shared/components)(/|$)', message: 'A model is pure: no composition or UI imports.' },
        { regex: '^@/modules/[^/]+/(state|ui)(/|$)', message: 'A model is pure: no state or UI imports.' },
        ...(later.length
          ? [{ regex: `^@/modules/(${later.join('|')})/model(/|$)`, message: `Model order: ${m} may not import a later model (ADR 0001).` }]
          : []),
      ]),
    },
    {
      ...layer('state'),
      rules: restrictImports([
        deepInto(m),
        UP,
        APP_DB,
        { regex: '^@/modules/[^/]+/ui(/|$)', message: 'A slice may not import UI.' },
        {
          regex: '^@/composition(?!/store(/index)?$|/store/(dal-provider|shared-records)$|/data/)',
          message: 'From composition/ a slice imports only the store type, the DAL type, getDAL and the shared load and save (ADR 0001).',
        },
        { regex: '^@/composition/(store(/index)?|data/.+)$', allowTypeImports: true, message: 'A slice imports only types from the root store and the DAL.' },
      ]),
    },
    {
      ...layer('ui'),
      rules: restrictImports([
        deepInto(m),
        UP,
        APP_DB,
        { regex: '^@/composition(?!/store(/index)?$)', message: 'From composition/ UI imports only the store hook (ADR 0001).' },
      ]),
    },
    // Tests may also import any module's index and composition/.
    { files: [`modules/${m}/**/__tests__/**/*.{ts,tsx}`], rules: restrictImports([deepInto(m)]) },
  ];
});

const config = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Part of next/typescript but not a house rule: 23 unused vars and 6 require() calls exist today.
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      // No @ts-ignore anywhere; @ts-expect-error only in tests (relaxed below).
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-ignore': true, 'ts-nocheck': true, 'ts-expect-error': true }],
      'no-restricted-imports': ['error', { paths: bannedPackages }],
      'no-restricted-syntax': [
        'error',
        { selector: "JSXOpeningElement[name.name='Slider']", message: NO_SLIDERS },
        { selector: "JSXAttribute[name.name='type'][value.value='range']", message: NO_SLIDERS },
        {
          selector: "ImportDeclaration[source.value='@/shared/lib/zod'] > ImportSpecifier[imported.name='z']",
          message: 'Write `import * as z`: the `z` object carries every Zod language pack into the page (57 KB gzip).',
        },
        { selector: 'Literal[value=1.29]', message: OLD_PS },
        { selector: 'Literal[value=27.61]', message: OLD_PS },
        {
          selector: "MemberExpression[object.object.name='process'][object.property.name='env'][property.name='NEXT_PUBLIC_AUTH_ENABLED']",
          message: 'Call isAuthEnabled() from platform/runtime/auth-flag.ts, so "false" cannot turn auth on.',
        },
        {
          selector: "MemberExpression[property.name='randomUUID']",
          message: 'Call newId() from shared/lib/new-id.ts: browsers leave randomUUID out on plain http, as at a NAS address.',
        },
      ],
    },
  },
  ...moduleBlocks,
  {
    files: ['shared/**/*.{ts,tsx}'],
    ignores: ['**/__tests__/**'],
    rules: restrictImports([{ regex: '^@/(?!shared/)', message: 'shared/ imports shared/ only (ADR 0001).' }]),
  },
  {
    files: ['platform/**/*.{ts,tsx}'],
    ignores: ['**/__tests__/**'],
    rules: restrictImports([{ regex: '^@/(modules|composition|app)(/|$)', message: 'platform/ imports shared/, platform/ and db/ only (ADR 0001).' }]),
  },
  {
    files: ['db/**/*.ts'],
    ignores: ['db/seed.ts'],
    rules: restrictImports([
      { regex: '^@/(composition|app)(/|$)', message: 'db/ imports shared/, platform/ and module models only (ADR 0001).' },
      { regex: '^@/modules/[^/]+/(?!model$)', message: "db/ imports a module's model through its index.ts (ADR 0001)." },
    ]),
  },
  {
    files: ['app/**/*.{ts,tsx}'],
    ignores: ['**/__tests__/**', '**/*.test.{ts,tsx}'],
    rules: restrictImports([
      { regex: '^@/modules/[^/]+/(model|state)/', message: "Import a module's model or state through its index.ts (ADR 0001)." },
    ]),
  },
  {
    files: ['composition/**/*.{ts,tsx}'],
    rules: restrictImports([{ regex: '^@/app(/|$)', message: 'composition/ may not import app/ (ADR 0001).' }]),
  },
  {
    files: ['composition/{connectors,settings,shell,agent-changes}/**/*.{ts,tsx}', 'composition/data/{migration,ui}/**/*.{ts,tsx}'],
    ignores: ['**/__tests__/**', '**/*.test.{ts,tsx}'],
    rules: restrictImports([
      { regex: '^@/app(/|$)', message: 'composition/ may not import app/ (ADR 0001).' },
      { regex: '^@/modules/[^/]+/(model|state)/', message: "Import a module's model or state through its index.ts (ADR 0001)." },
    ]),
  },
  {
    // The program over an exported file is bundled from here: what writes to the database must never come along.
    files: ['composition/mcp/**/*.ts'],
    rules: restrictImports([
      { regex: '^@/app(/|$)', message: 'composition/ may not import app/ (ADR 0001).' },
      { regex: '(^@/composition|^\\.\\.)/public-api(/|$)|^@/db(/|$)|/dal-server$', message: 'The MCP server over an exported file only reads: what writes stays in composition/public-api/.' },
    ]),
  },
  {
    // Slices save through the DAL. One exception keeps per-browser values: settings-slice (UI
    // preferences). Revenue and the gridlock threshold are portfolio settings now.
    files: ['modules/*/state/**/*.ts', 'composition/store/**/*.ts'],
    ignores: ['**/__tests__/**', 'composition/store/settings-slice.ts'],
    rules: {
      'no-restricted-globals': ['error', { name: 'localStorage', message: 'Slices save through the DAL: call a recordWriter or updateProject().' }],
      'no-restricted-properties': ['error', { object: 'window', property: 'localStorage', message: 'Slices save through the DAL: call a recordWriter or updateProject().' }],
    },
  },
  {
    files: ['**/__tests__/**', '**/*.test.{ts,tsx}'],
    rules: {
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-ignore': true, 'ts-nocheck': true, 'ts-expect-error': 'allow-with-description' }],
    },
  },
]);

export default config;
