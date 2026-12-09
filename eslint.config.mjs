import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const compat = new FlatCompat({
  baseDirectory: __dirname,
});

// House rules from AGENTS.md, enforced. eslint.config.test.ts proves each one fires.
const NO_SLIDERS = 'No sliders for 1-10 judgments: use a discrete button group (AGENTS.md, report 13).';
const OLD_PS = 'Deprecated Ps coefficient (1.29 / -27.61): use DEFAULT_PS_MODEL from data/constants.ts.';

const bannedPackages = [
  { name: 'shepherd.js', message: 'AGPL, incompatible with MIT: use driver.js (docs/architecture/dependency-audit.md).' },
  { name: 'glpk.js', message: 'GPL-3.0, incompatible with MIT: use yalps (docs/architecture/dependency-audit.md).' },
  { name: 'jest-axe', message: 'The project runs Vitest: use vitest-axe.' },
  { name: '@radix-ui/react-slider', message: NO_SLIDERS },
];

const config = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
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
        { selector: 'Literal[value=1.29]', message: OLD_PS },
        { selector: 'Literal[value=27.61]', message: OLD_PS },
      ],
    },
  },
  {
    // lib/ holds pure functions. shared-data-client is the one DAL orchestration helper.
    files: ['lib/**/*.{ts,tsx}'],
    ignores: ['lib/**/__tests__/**', 'lib/shared-data-client.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: bannedPackages,
          patterns: [{ group: ['@/store', '@/store/*', '@/components/*'], message: 'lib/ is pure: no store or component imports.' }],
        },
      ],
    },
  },
  {
    // Slices save through the DAL. Two known exceptions keep per-browser values: settings-slice (UI
    // preferences) and prism-portfolio-slice (analytics inputs; whether DB mode should share them is open).
    files: ['store/**/*.ts'],
    ignores: ['store/__tests__/**', 'store/settings-slice.ts', 'store/prism-portfolio-slice.ts'],
    rules: {
      'no-restricted-globals': ['error', { name: 'localStorage', message: 'Slices save through the DAL: call persist() or updateProject().' }],
      'no-restricted-properties': ['error', { object: 'window', property: 'localStorage', message: 'Slices save through the DAL: call persist() or updateProject().' }],
    },
  },
  {
    files: ['**/__tests__/**', '**/*.test.{ts,tsx}'],
    rules: {
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-ignore': true, 'ts-nocheck': true, 'ts-expect-error': 'allow-with-description' }],
    },
  },
];

export default config;
