// The model order of ADR 0001 (docs/architecture/adr-0001-modular-monolith.md): a model may import
// only the models above it. eslint.config.mjs and scripts/check-module-graph.mjs both read this list.
export const MODULES = [
  'financials',
  'projects',
  'strategy',
  'prism',
  'gates',
  'qualification',
  'ideas',
  'scenarios',
  'portfolio',
  'methodology',
  'onboarding',
];
