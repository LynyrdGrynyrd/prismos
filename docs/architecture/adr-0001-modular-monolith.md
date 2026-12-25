# ADR 0001: Modular monolith, reached in one move

- **Status:** accepted by the owner, 2026-12-09. Amended the same day for model order A (owner decision) and for the gaps the X-01 spec found (`docs/specs/platform.md`). Applied in December 2026: the whole tree follows it. The text below is the decision as it was made.
- **File map:** [`adr-0001-module-map.tsv`](adr-0001-module-map.tsv), generated on 2026-12-09: 314 files (210 sources, 104 tests), current path to target path.

## Context

PrismOS is about 37,000 lines of TypeScript, organized by layer: one `types/`, one `lib/`, one `store/`, with feature folders only under `components/`. The roadmap adds about a dozen features, and most of them change the same few files: `components/pipeline/ProjectDetailView.tsx` (1,070 lines), `types/prism-project.ts` (620 lines) and the two gate-decision models. Agents working in parallel on those files will collide, and the layer folders give no place for a feature's model, state and UI to live together.

Measured on 2026-12-09:

- The feature folders under `components/` barely import each other. Outside `ui/` and `shared/`, the most is 18 imports, from `prism/`; every other pair has 3 or fewer.
- Most cross-folder cycles come from four files that compose everything: the root store (`store/index.ts`), the data-access wiring (`lib/dal-*.ts`), the app shell (`Header`, `Sidebar`) and the project page.
- Among pure model files (types and logic), there are three real cycles: financials and projects, gates and projects (through `lib/stage-gate-linker.ts`), and platform and the domain types (through the data-access wiring).

## Decision

One application and one deployable, split into modules with enforced boundaries, reached in a single move before feature work starts. The owner chose one move over a gradual migration.

### Layout

```
app/                    Next.js routes only: each page imports from modules and composition
composition/            wires modules together: root store, data-access wiring, providers,
                        app shell (Header, Sidebar, AppShell), data management, demo data, settings page,
                        test fixtures shared across modules (testing/fixtures/)
modules/<name>/
  model/                types with their Zod schemas, and pure logic; index.ts is the public entry
  state/                the module's Zustand slice; index.ts is the public entry
  ui/                   React components, imported by file path (no UI barrel, to keep client bundles small)
platform/               infrastructure with no domain knowledge: auth, runtime and env checks, browser storage
shared/                 design system and generic helpers: ui/ (shadcn), components/ (ChartFrame, KpiCard, ...), lib/, hooks/
db/, drizzle/           stay where they are (drizzle-kit configuration names them)
```

Modules, in model order. A model may import only the models above it in this list:

1. `financials`: the project's financial inputs, ECV, Monte Carlo, fuzzy pay-off, gate formulas.
2. `projects`: the project record with the PRISM evaluation and gate-decision records it embeds, lifecycle (`settleProject`), the stage-to-gate mapping, labels, budget, time to market, pipeline UI.
3. `strategy`: strategic buckets and their targets, bucket allocation and balance, OKRs and their coverage.
4. `prism`: criteria, scoring, the Ps model, AI raters, prompts, recalibration.
5. `gates`: gate reviews, decisions, the one-pager, post-launch reviews, value realization.
6. `qualification`: customer qualification and the trial log.
7. `ideas`: idea intake and review; promotion to a project.
8. `scenarios`: what-if scenarios and the optimizer.
9. `portfolio`: analytics, end markets, NPVI, dashboard and review pack.
10. `methodology`: framework content and calculators.
11. `onboarding`: tour and landing page.

A new module takes a place in this order when its spec is written, as `strategy` did (S-01, `docs/specs/strategy.md`).

### Dependency rules

| From | May import |
|-|-|
| `shared/` | `shared/` only |
| `platform/` | `shared/`, `platform/`, `db/` |
| `modules/<m>/model` | `shared/`, `platform/`, its own model, and the `model/index.ts` of modules earlier in the order |
| `modules/<m>/state` | everything a model may import, any module's `model/index.ts`, its own state, any module's `state/index.ts`, `import type` of the root store type, and the data-access hooks below |
| `modules/<m>/ui` | `shared/`, `platform/`, any module's `model/index.ts` and `state/index.ts`, any module's `ui/` file, and the store hook from `composition/store` |
| `composition/` | everything except `app/` |
| `db/` | `shared/`, `platform/`, any module's `model/index.ts`; `db/seed.ts` is an entry point and imports like `app/` |
| `app/` | everything |
| tests (`__tests__/`) | what their layer may import, any module's `index.ts`, `composition/`, and `composition/testing/fixtures/` |

Four imports point up from a module, because Zustand keeps one store and slices load and save through one data-access layer: the store hook, `getDAL` and `tryGetDAL` from `composition/store/dal-provider.ts`, the shared load and save from `composition/store/shared-records.ts`, and `import type` of the DAL from `composition/data/`. Deep imports into another module's `model/` or `state/` (anything other than its `index.ts`) are not allowed.

Cycles count value imports only. The root store and its slices import each other's types, which is not a cycle. A module's `ui/` may import another module's `ui/`, so there is no module-level cycle check across layers; the graph check works on files.

### Enforcement

- ESLint `no-restricted-imports` blocks, generated per module and layer in `eslint.config.mjs` from the one module list in `scripts/module-order.mjs`; `eslint.config.test.ts` proves each rule fires. No new dependency.
- A script, `scripts/check-module-graph.mjs`, fails on a model that imports a later model, on any import the table above forbids (a cross-check on lint), and on a cycle of value imports between files. It runs in `verify:fast`.
- AGENTS.md and `docs/reference/architecture-map.md` are rewritten for the new layout in the same change.

## The move

The move changes no behavior. It is file moves, import rewrites, and these fixes, found by checking the target layout against the rules above. The map's third column names the symbols that leave a file when it is split.

| Import that breaks a rule | Fix |
|-|-|
| `store/prism-project-slice.ts` -> `data/demo-sets.ts` | `composition/` picks the demo set: `StoreProvider` passes it to `loadPrismData`, which seeds it on the first visit. Loading it lazily, to take it out of every page's startup cost (performance finding PERF-2), is X-12 |
| `store/prism-portfolio-slice.ts` -> `lib/shared-data-client.ts` | `makeEmptyPortfolio` moves to `modules/portfolio/model/`; the replace-all action stays in `composition/data/` |
| `components/dashboard/DemoDataBanner.tsx` -> four data-management files | `DemoDataBanner` moves to `composition/data/ui/` |
| `components/dashboard/PrismDashboard.tsx` -> `DemoDataBanner` | `app/(app)/dashboard/page.tsx` passes `DemoDataBanner` to `PrismDashboard`, which renders it in the same place |
| `components/pipeline/PipelinePageContent.tsx` -> `lib/import-export.ts` | Split the CSV builder and its tests into `modules/projects/model/project-csv.ts`; JSON export stays in `composition/data/` |
| `components/ideas/create-prism-project-from-idea.ts` -> `data/demo-portfolio.ts` | `DEMO_PORTFOLIO_ID`, the default it reads, moves into `modules/portfolio/model/` |
| `store/prism-portfolio-slice.ts` and `PrismCalculator.tsx` -> `data/constants.ts` | `data/constants.ts` becomes `modules/prism/model/ps-model.ts` (Ps model, debate threshold); the TRL labels go to projects, the gate ECV text to financials and the NPVI benchmarks to portfolio |
| `components/shared/chart-colors.ts` -> `types/prism-project.ts` | `chart-colors.ts` (only `INNOVATION_TYPE_COLOR`) and its guard test move to `modules/projects/ui/` |
| `lib/monte-carlo.ts` and `lib/financial-calculator.ts` -> `types/prism-project.ts` | `ProjectFinancials` and its schema move to `modules/financials/model/project-financials.ts`; Monte Carlo takes the financial inputs instead of a project |
| `types/prism-project.ts` -> the evaluation and gate-decision schemas (projects -> prism, gates) | Both files move into `modules/projects/model/`; `types/gate.ts` becomes `gate-decision.ts` |
| `types/prism-evaluation.ts` -> `PsModelTypeSchema` (projects -> portfolio) | `PsModelTypeSchema` moves into `prism-evaluation.ts` |
| `lib/prism-calculator.ts` and `data/constants.ts` -> `PsModelConfig` (prism -> portfolio) | `PsModelConfig`, its schema and `psModelLabel` move to `modules/prism/model/ps-model.ts` |
| `lib/format-utils.ts` -> `types/prism-project.ts` (shared -> projects) | `END_MARKET_LABELS` and `SUSTAINABILITY_LABELS` move to `modules/projects/model/project-labels.ts` |
| 52 test imports across modules, mostly through two fixture files | The fixtures move to `composition/testing/fixtures/` |
| `lib/__tests__/dal-contract.test.ts` -> `app/api` routes | The test moves to `app/api/dal/__tests__/` |

### How the move is proved

1. `npm run verify` (lint with the new rules, doc path check, typecheck, all unit tests, build) passes.
2. `npm run test:e2e` passes with the same count as before the move.
3. `scripts/check-module-graph.mjs` reports 0 rule violations and 0 cycles.
4. Before and after the move, a screenshot sweep of every route at 375, 768 and 1440 px in both themes produces identical images.
5. `git diff --stat -M` shows renames for every file in the map, plus the fixes and the rewritten imports.

The X-01 spec adds four checks: the same unit test count, identical CSS, First Load JS per route within 2%, and no import left on an old path.

## Consequences

- One large diff, made and reviewed before any feature branch starts. No feature work runs during the move, because every file changes path.
- Later work lands inside one module, so parallel agents collide less. The roadmap specs name the module each change belongs to.
- Types are derived from the Zod schemas after the move, module by module (owner decision, 2026-12-09). That is also how `exactOptionalPropertyTypes` gets turned on. It is a separate step, so the move's diff stays a pure move.
- `docs/plans/` and the dated audits keep their old paths; they are history.

## Simplifications that follow (each in the roadmap)

- One gate-decision model instead of two: `GateReviewRecord` and the embedded `gateDecisions`, which only the analytics read (state-machine finding SM-17).
- Split `ProjectDetailView.tsx` along the project sub-navigation (UI review D2): overview, PRISM, financials, one-pager.
- One scoring control (the methodology calculator reuses `ScoreButtonGroup`), one KPI card, one section title (UI review D5, D6, D15).
- Delete the code that has no callers, after showing the evidence (owner decision, 2026-12-09).
