# ADR 0001: Modular monolith, reached in one move

- **Status:** accepted by the owner, 2026-12-09. Not yet applied; the move is the first build step in `docs/ROADMAP.md`.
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
                        app shell (Header, Sidebar, AppShell), data management, demo data, settings page
modules/<name>/
  model/                types with their Zod schemas, and pure logic; index.ts is the public entry
  state/                the module's Zustand slice; index.ts is the public entry
  ui/                   React components, imported by file path (no UI barrel, to keep client bundles small)
platform/               infrastructure with no domain knowledge: auth, runtime and env checks, browser storage
shared/                 design system and generic helpers: ui/ (shadcn), components/ (ChartFrame, KpiCard, ...), lib/, hooks/
db/, drizzle/           stay where they are (drizzle-kit configuration names them)
```

Modules, in model order. A model may import only the models above it in this list:

1. `financials`: ECV, Monte Carlo, fuzzy pay-off, gate formulas.
2. `projects`: the project record, lifecycle (`settleProject`), the stage-to-gate mapping, budget, time to market, pipeline UI.
3. `prism`: criteria, evaluations, the Ps model, AI raters, prompts, recalibration.
4. `gates`: gate reviews, decisions, the one-pager, post-launch reviews, value realization.
5. `qualification`: customer qualification and the trial log.
6. `ideas`: idea intake and review; promotion to a project.
7. `scenarios`: what-if scenarios and the optimizer.
8. `portfolio`: analytics, buckets, OKR coverage, end markets, dashboard and review pack.
9. `methodology`: framework content and calculators.
10. `onboarding`: tour and landing page.

New modules from the roadmap (for example `strategy` for OKR management and the scorecards) take a place in this order when their spec is written.

### Dependency rules

| From | May import |
|-|-|
| `shared/` | `shared/` only |
| `platform/` | `shared/`, `platform/` |
| `modules/<m>/model` | `shared/`, `platform/`, its own model, and the `model/index.ts` of modules earlier in the order |
| `modules/<m>/state` | everything a model may import, any module's `model/index.ts`, its own state, and `import type` of the root store type |
| `modules/<m>/ui` | `shared/`, `platform/`, any module's `model/index.ts` and `state/index.ts`, any module's `ui/` file, and the store hook from `composition/store` |
| `composition/` | everything except `app/` |
| `app/` | everything |

The store hook is the only import that points up from a module, because Zustand keeps one store. Deep imports into another module's `model/` or `state/` (anything other than its `index.ts`) are not allowed.

### Enforcement

- ESLint `no-restricted-imports` blocks, generated per module in `eslint.config.mjs`, the same mechanism that keeps `lib/` pure today. No new dependency.
- A script, `scripts/check-module-graph.mjs`, checks the model order and fails on any cycle between modules. It runs in `verify:fast`.
- AGENTS.md and `docs/reference/architecture-map.md` are rewritten for the new layout in the same change.

## The move

The move changes no behavior. It is file moves, import rewrites, and these twelve fixes, found by checking the target layout against the rules above:

| Import that breaks a rule | Fix |
|-|-|
| `store/prism-project-slice.ts` -> `data/demo-sets.ts` | Move demo seeding into `composition/` (this also removes the demo data from every page's startup cost, performance finding PERF-2) |
| `store/prism-portfolio-slice.ts` -> `lib/shared-data-client.ts` | Move the replace-all action into `composition/data/` |
| `components/dashboard/DemoDataBanner.tsx` -> four data-management files | `DemoDataBanner` moves to `composition/data/ui/` |
| `components/pipeline/PipelinePageContent.tsx` -> `lib/import-export.ts` | Split the CSV builder into `modules/projects/model/project-csv.ts`; JSON export stays in `composition/data/` |
| `components/ideas/create-prism-project-from-idea.ts` -> `data/demo-portfolio.ts` | Move the default it reads into `modules/portfolio/model/` |
| `store/prism-portfolio-slice.ts` and `PrismCalculator.tsx` -> `data/constants.ts` | Split `data/constants.ts` among prism (Ps model, debate threshold), projects (TRL labels), financials (gate ECV text) and portfolio (NPVI benchmarks) |
| `components/shared/chart-colors.ts` -> `types/prism-project.ts` | `INNOVATION_TYPE_COLOR` moves to `modules/projects/ui/` |
| `lib/monte-carlo.ts` -> `types/prism-project.ts` | Monte Carlo takes the financial inputs instead of a project |

### How the move is proved

1. `npm run verify` (lint with the new rules, doc path check, typecheck, all unit tests, build) passes.
2. `npm run test:e2e` passes with the same count as before the move.
3. `scripts/check-module-graph.mjs` reports 0 rule violations and 0 cycles.
4. Before and after the move, a screenshot sweep of every route at 375, 768 and 1440 px in both themes produces identical images.
5. `git diff --stat -M` shows renames for every file in the map, plus the twelve fixes and the rewritten imports.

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
