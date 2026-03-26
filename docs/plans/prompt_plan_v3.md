# PrismOS Phase 3 — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add four valuation model features to PrismOS: Fuzzy Pay-Off per-project integration, Monte Carlo ECV simulation, scenario planning sandbox, and post-launch value realization tracking.

**Architecture:** Layer-ordered implementation (Types → Lib → Tests → Store → UI). Each layer is a build gate — `tsc --noEmit` must pass before proceeding. Pure calculation functions in `lib/` with 100% test coverage. Store slices with Immer mutations. UI components use shadcn/ui + Recharts. All per CLAUDE.md conventions.

**Tech Stack:** Next.js 15 App Router, TypeScript strict, Zustand 5 + Immer, shadcn/ui + Tailwind 3, Recharts 3, Zod 3.x, React Hook Form, Vitest + vitest-axe, Lucide React, Sonner.

---

## File Ownership Rules

| Hot File | Owned By Tasks | Constraint |
|-|-|-|
| `types/prism-project.ts` | 1.1 | Single modification |
| `types/fuzzy-payoff.ts` | 1.1 | Single modification |
| `store/prism-financial-slice.ts` | 4.1 | Single owner |
| `store/index.ts` | 4.2, 4.3 | Sequential |
| `components/financials/FinancialModelingView.tsx` | 5.1, 5.2 | Sequential |
| `components/pipeline/ProjectDetailView.tsx` | 5.5, 5.8 | Sequential |
| `components/shared/AppShell.tsx` | 5.4 | Single owner |
| `components/portfolio/PortfolioPageContent.tsx` | 5.6 | Single owner |
| `data/demo-portfolio.ts` | 5.7 | Single owner |

### Safe Parallel Groups

- **Layer 1**: Tasks 1.1, 1.2, 1.3 create/modify separate files — parallel-safe
- **Layer 2**: Tasks 2.1, 2.2, 2.3 are in separate lib files — parallel-safe
- **Layer 3**: Tasks 3.1, 3.2, 3.3 test separate lib files — parallel-safe
- **Layer 4**: Tasks 4.1, 4.2, 4.3 modify separate slice files — parallel-safe (except 4.2 and 4.3 share `store/index.ts` — sequential)
- **Layer 5**: Tasks 5.1-5.2 share FinancialModelingView — sequential. Tasks 5.3, 5.4, 5.5, 5.6 are independent — parallel-safe.

---

## Layer 1: Types & Schemas

> New Zod schemas + interface extensions. Run all three in parallel.

---

### Task 1.1 — Extend Fuzzy Payoff Types + Add Monte Carlo Field

**Model: haiku**

**Files:**
- Modify: `types/fuzzy-payoff.ts`
- Modify: `types/prism-project.ts`

- [ ] **Step 1: Extend StoredFuzzyPayoffSchema**

Add cached computed fields to `StoredFuzzyPayoffSchema` in `types/fuzzy-payoff.ts`:

```typescript
export const StoredFuzzyPayoffSchema = z.object({
  npvPessimistic: z.number(),
  npvMostLikely: z.number(),
  npvOptimistic: z.number(),
  computedAt: z.string(),
  rov: z.number().optional(),
  /** Matches `positiveAreaFraction` from FuzzyPayoffResult — same name for consistency. UI labels as "Success Factor". */
  positiveAreaFraction: z.number().min(0).max(1).optional(),
  possibilisticMean: z.number().optional(),
});
```

Update the `StoredFuzzyPayoff` type alias accordingly. **NOTE**: Use `positiveAreaFraction` (not `successFactor`) to match the existing `FuzzyPayoffResult` type returned by `calculateFuzzyPayoff()`.

- [ ] **Step 2: Add monteCarlo field to ProjectFinancials**

In `types/prism-project.ts`, import `StoredMonteCarloSchema` from `types/monte-carlo.ts` and add:

```typescript
monteCarlo?: StoredMonteCarlo;
```

to both the Zod schema and the TypeScript interface.

- [ ] **Step 3: Verify tsc --noEmit passes**

Run: `npx tsc --noEmit`
Expected: 0 errors (may need Task 1.2 to complete first for the import to resolve)

---

### Task 1.2 — Monte Carlo Types

**Model: haiku**

**Files:**
- Create: `types/monte-carlo.ts`

- [ ] **Step 1: Write the Monte Carlo type file**

Create `types/monte-carlo.ts` with:
- `DistributionConfigSchema` — triangular or uniform, min/mode/max
- `MonteCarloConfigSchema` — iterations + distribution per probability input + optional saleValue distribution
- `MonteCarloResultSchema` — ecvSamples, histogram bins, P10/P25/P50/P75/P90, mean, stdDev, probabilityPositive
- `StoredMonteCarloSchema` — config + summary results (no raw samples)
- All with corresponding TypeScript types via `z.infer`

Per spec-v3.md §2.2.2 for exact field definitions.

- [ ] **Step 2: Verify tsc --noEmit passes**

---

### Task 1.3 — Scenario + Post-Launch Review Types

**Model: haiku**

**Files:**
- Create: `types/scenario.ts`
- Create: `types/post-launch-review.ts`

- [ ] **Step 1: Write scenario types**

Create `types/scenario.ts` with `ScenarioSchema`, `ScenarioResultSchema`, and `ScenarioDeltaSchema` per spec-v3.md §2.3.1. The `ScenarioDelta` type is used by `compareScenarios()` in `lib/scenario-engine.ts`.

- [ ] **Step 2: Write post-launch review types**

Create `types/post-launch-review.ts` with `PostLaunchReviewSchema` per spec-v3.md §2.4.1.

- [ ] **Step 3: Verify tsc --noEmit passes**

---

## BUILD GATE 1

Run `npx tsc --noEmit`. All type files must compile with zero errors before Layer 2.

---

## Layer 2: Pure Calculation Functions

> No store imports, no side effects. Run all three in parallel.

---

### Task 2.1 — Monte Carlo Simulation Engine

**Model: sonnet**

**Files:**
- Create: `lib/monte-carlo.ts`

- [ ] **Step 1: Implement distribution sampling**

```typescript
/**
 * Sample from a configured probability distribution.
 * @see Devroye, L. (1986). Non-Uniform Random Variate Generation. Ch. 12 (triangular).
 */
export function sampleDistribution(config: DistributionConfig): number
```

Triangular: inverse CDF method. Uniform: `min + Math.random() * (max - min)`.

- [ ] **Step 2: Implement main simulation loop**

```typescript
/**
 * Run Monte Carlo simulation for ECV at a specific gate.
 * Samples probability inputs from configured distributions, computes ECV per iteration.
 * @see Cooper, R.G. (2023). Gate-specific ECV formulas.
 */
export function runMonteCarloEcv(
  gateNumber: number,
  financials: ProjectFinancials,
  config: MonteCarloConfig,
): MonteCarloResult
```

For each iteration: sample Pc, Pd, Pv (optionally Pf, S) → compute Pt = Pd × Pv → compute ECV via gate-specific formula → collect sample.

- [ ] **Step 3: Implement histogram builder + percentile extraction**

```typescript
export function buildHistogram(samples: number[], binCount?: number): HistogramBin[]
export function percentile(sortedSamples: number[], p: number): number
```

Default 30 bins. Percentile uses linear interpolation.

---

### Task 2.2 — Scenario Engine

**Model: sonnet**

**Files:**
- Create: `lib/scenario-engine.ts`

- [ ] **Step 1: Implement scenario result calculator**

```typescript
/**
 * Calculate aggregate portfolio metrics for a subset of projects.
 */
export function calculateScenarioResult(
  projects: PrismProject[],
  includedIds: string[],
): ScenarioResult
```

Sum ECV, sum resourcesRemaining, compute PI, count by innovation type, aggregate ROV if available.

- [ ] **Step 2: Implement greedy portfolio optimizer**

```typescript
/**
 * Greedy optimizer: rank by PI, include until resource constraint exhausted.
 * @see Cooper, R.G. (2023). Productivity Index for portfolio ranking.
 */
export function optimizePortfolio(
  projects: PrismProject[],
  resourceConstraint: number,
): string[]
```

- [ ] **Step 3: Implement scenario comparison**

```typescript
export function compareScenarios(
  baseline: ScenarioResult,
  scenario: ScenarioResult,
): ScenarioDelta
```

---

### Task 2.3 — Value Realization Calculations

**Model: haiku**

**Files:**
- Create: `lib/value-realization.ts`

- [ ] **Step 1: Implement variance calculations**

```typescript
export function calculateRevenueVariance(actual: number, projected: number): { variance: number; variancePercent: number }
export function calculateCostVariance(actual: number, projected: number): { variance: number; variancePercent: number }
export function calculateTimeVariance(actualDate: string, targetDate: string): { daysDelta: number; onTime: boolean }
```

- [ ] **Step 2: Implement portfolio-level aggregation**

```typescript
export function calculatePortfolioRealization(reviews: PostLaunchReview[]): {
  avgRevenueVariance: number;
  avgCostVariance: number;
  hitRate: number;
  reviewCount: number;
}
```

---

## BUILD GATE 2

Run `npx tsc --noEmit`. All lib files must compile before Layer 3.

---

## Layer 3: Unit Tests

> 100% coverage for lib/ functions. Run all three in parallel.

---

### Task 3.1 — Monte Carlo Tests

**Model: sonnet**

**Files:**
- Create: `lib/__tests__/monte-carlo.test.ts`

- [ ] **Step 1: Test distribution sampling**

- Uniform: samples within [min, max], mean ≈ (min+max)/2 over 10K samples (±5%)
- Triangular: samples within [min, max], mode is most frequent bin
- Edge: min === max → always returns min
- Edge: mode === min or mode === max

- [ ] **Step 2: Test Monte Carlo ECV simulation**

- Gate 3 with known point estimates → P50 ≈ point-estimate ECV (±10%)
- Gate 5 (simplified formula) → verify P50
- All-zero probabilities → all samples ≤ 0
- Robo-Picker fixture: P50 within 15% of published ECV
- `probabilityPositive` in [0, 1]

- [ ] **Step 3: Test histogram + percentile**

- 100 identical values → single bin
- Known sorted array → exact percentile extraction
- P0 = min, P100 = max
- Empty array → guard (throw or return 0)

- [ ] **Step 4: Run tests**

Run: `npx vitest run lib/__tests__/monte-carlo.test.ts`
Expected: all pass, 100% coverage on `lib/monte-carlo.ts`

---

### Task 3.2 — Scenario Engine Tests

**Model: sonnet**

**Files:**
- Create: `lib/__tests__/scenario-engine.test.ts`

- [ ] **Step 1: Test scenario result calculator**

- 3 projects, include 2 → correct aggregate ECV, PI, innovation balance
- Include none → zero ECV, null PI, zero counts
- Include all → matches full portfolio
- Project with FPOM → aggregate ROV populated

- [ ] **Step 2: Test greedy optimizer**

- 3 projects, constraint allows 2 → highest-PI pair selected
- Constraint = 0 → empty result
- Constraint = Infinity → all projects
- Ties in PI → deterministic ordering (by name fallback)
- **Fill pass**: after greedy, smaller projects that fit in remaining capacity are included
- Heterogeneous sizes: verify fill pass catches cases greedy misses

- [ ] **Step 3: Test scenario comparison**

- Baseline vs. subset → correct deltas (positive/negative)
- Identical scenarios → all deltas = 0

- [ ] **Step 4: Run tests**

Run: `npx vitest run lib/__tests__/scenario-engine.test.ts`

---

### Task 3.3 — Value Realization Tests

**Model: haiku**

**Files:**
- Create: `lib/__tests__/value-realization.test.ts`

- [ ] **Step 1: Test variance calculations**

- Revenue: actual $1.2M vs projected $1M → +20%, +$200K
- Cost: actual $600K vs projected $500K → +20% overrun
- Time: actual 2026-06-15 vs target 2026-06-01 → 14 days late, onTime=false
- **Zero projected → variancePercent must be `null`** (not 0%, not Infinity)
- Negative projected revenue (loss scenario) → variance still computes correctly

- [ ] **Step 2: Test portfolio realization**

- 3 reviews: 2 met objectives, 1 didn't → hitRate = 66.7%
- Empty reviews → hitRate = 0, reviewCount = 0

- [ ] **Step 3: Run tests**

Run: `npx vitest run lib/__tests__/value-realization.test.ts`

---

## BUILD GATE 3

Run `npx vitest run lib/__tests__/monte-carlo.test.ts lib/__tests__/scenario-engine.test.ts lib/__tests__/value-realization.test.ts`. All tests pass, 100% coverage on new lib files.

---

## Layer 4: Store Slices

> Zustand + Immer mutations. Parallel-safe except index.ts registration.

---

### Task 4.1 — Financial Slice Extensions (FPOM + MC)

**Model: sonnet**

**Files:**
- Modify: `store/prism-financial-slice.ts`

- [ ] **Step 1: Add updateFuzzyPayoff action**

```typescript
updateFuzzyPayoff: (projectId: string, inputs: FuzzyPayoffInputs) => void
```

Calls `calculateFuzzyPayoff(inputs)`, stores inputs + cached results (rov, positiveAreaFraction, possibilisticMean) + computedAt on `project.financials.fuzzyPayoff`. **MUST call `calculateAllFinancials()` after** — this is the established pattern for all financial slice mutations.

- [ ] **Step 2: Add updateMonteCarlo action**

```typescript
updateMonteCarlo: (projectId: string, stored: StoredMonteCarlo) => void
```

Stores config + summary on `project.financials.monteCarlo`. **MUST call `calculateAllFinancials()` after.**

- [ ] **Step 3: Add clearFuzzyPayoff and clearMonteCarlo actions**

Both must call `calculateAllFinancials()` + `saveProjectsToStorage()` to maintain consistency.

- [ ] **Step 4: Verify tsc --noEmit passes**

---

### Task 4.2 — Scenario Slice

**Model: sonnet**

**Files:**
- Create: `store/scenario-slice.ts`
- Modify: `store/index.ts` (register slice)

- [ ] **Step 1: Create scenario slice**

CRUD operations for scenarios, persisted to `prismos-scenarios` in localStorage. Follow existing slice patterns (Immer producers, Zod validation on hydration).

- [ ] **Step 2: Register in store index**

- [ ] **Step 3: Write slice tests**

Create `store/__tests__/scenario-slice.test.ts` — CRUD + toggle + persistence.

---

### Task 4.3 — Post-Launch Review Slice

**Model: sonnet**

**Files:**
- Create: `store/post-launch-review-slice.ts`
- Modify: `store/index.ts` (register slice)

- [ ] **Step 1: Create post-launch review slice**

CRUD + auto-set `project.postLaunchReviewComplete` and `project.hitRateMet` on the parent project when a review is submitted. Persisted to `prismos-post-launch-reviews`.

**CRITICAL — cross-slice write**: This slice sets fields on `prismProjects` (owned by `prism-project-slice`). The slice state type MUST be `AppStore` (not the local slice type) so `state.prismProjects` is accessible. See `gate-review-slice.ts` for the established cross-slice cast pattern.

- [ ] **Step 2: Register in store index**

- [ ] **Step 3: Write slice tests**

Create `store/__tests__/post-launch-review-slice.test.ts` — CRUD + project flag propagation.

---

## BUILD GATE 4

Run `npx tsc --noEmit && npx vitest run`. All types compile, all tests pass.

---

## Layer 5: UI Components

> Components in dependency order. Parallel where possible.

---

### Task 5.1 — Fuzzy Pay-Off Tab in Financial Modeling View

**Model: sonnet**

**Files:**
- Create: `components/financials/FuzzyPayoffTab.tsx`
- Modify: `components/financials/FinancialModelingView.tsx` (add tab)

- [ ] **Step 1: Build FuzzyPayoffTab component**

3 number inputs (pessimistic/most-likely/optimistic), triangle SVG viz (reuse pattern from methodology calculator), results cards (ROV, Success Factor, Possibilistic Mean, α, β), uncertainty warning badge, save button.

Pre-populate from ECV if available: pessimistic = ECV × 0.5, most-likely = ECV, optimistic = ECV × 2.0.

- [ ] **Step 2: Wire into FinancialModelingView**

Add "Fuzzy Pay-Off" tab alongside existing ECV dashboard tab.

- [ ] **Step 3: Write component tests**

Test: form input → results update, save button calls store action, uncertainty badge appears when success factor < 50%.

---

### Task 5.2 — Monte Carlo Tab in Financial Modeling View

**Model: sonnet**

**Files:**
- Create: `components/financials/MonteCarloTab.tsx`
- Create: `components/financials/MonteCarloHistogram.tsx`
- Create: `components/financials/DistributionConfigForm.tsx`
- Modify: `components/financials/FinancialModelingView.tsx` (add tab)

- [ ] **Step 1: Build DistributionConfigForm**

For each probability (Pc, Pd, Pv, optionally Pf): distribution type toggle, min/mode/max inputs. Defaults: point estimate ± 0.15, clamped to [0, 1].

- [ ] **Step 2: Build MonteCarloHistogram**

Recharts BarChart — 30 bins, gray bars, P10/P50/P90 as vertical ReferenceLine in amber/navy/amber. Tooltip shows bin range and count.

- [ ] **Step 3: Build MonteCarloTab**

Config form + run button + histogram + summary cards (P10, P50, P90, Mean, StdDev, P(ECV>0)) + save button. Run simulation via `runMonteCarloEcv()` in a `useCallback`. Show loading state during computation.

- [ ] **Step 4: Wire into FinancialModelingView**

Add "Monte Carlo" tab.

- [ ] **Step 5: Write component tests**

Test: default config from point estimates, run button triggers simulation, histogram renders, save persists.

---

### Task 5.3 — Scenario Sandbox Page

**Model: sonnet**

**Files:**
- Create: `components/scenarios/ScenarioPageContent.tsx`
- Create: `components/scenarios/ScenarioProjectList.tsx`
- Create: `components/scenarios/ScenarioMetrics.tsx`
- Create: `app/scenarios/page.tsx`

- [ ] **Step 1: Build ScenarioProjectList**

Checkbox list of all active projects, grouped by innovation type. "Select All" / "Deselect All" buttons. Optimize button with resource constraint input.

- [ ] **Step 2: Build ScenarioMetrics**

Live-updating KPI cards (Total ECV, Portfolio PI, Project Count, Resource Utilization), innovation balance bar chart, delta badges vs. baseline. Use `useMemo` with `calculateScenarioResult()`.

- [ ] **Step 3: Build ScenarioPageContent**

Two-column layout. Scenario name + save/load. Compose ProjectList + Metrics.

- [ ] **Step 4: Create route**

Thin wrapper page at `app/scenarios/page.tsx`.

- [ ] **Step 5: Write component tests**

Test: toggling checkbox recalculates metrics, optimizer selects correct subset, save persists scenario.

---

### Task 5.4 — Sidebar + Navigation Updates

**Model: haiku**

**Files:**
- Modify: `components/shared/AppShell.tsx`

- [ ] **Step 1: Add Scenarios link to sidebar**

Add under Portfolio section with `FlaskConical` icon (Lucide). Route: `/scenarios`.

---

### Task 5.5 — Post-Launch Review UI

**Model: sonnet**

**Files:**
- Create: `components/post-launch/PostLaunchReviewForm.tsx`
- Create: `components/post-launch/PostLaunchBanner.tsx`
- Modify: `components/pipeline/ProjectDetailView.tsx`

- [ ] **Step 1: Build PostLaunchBanner**

Displayed when `project.stage === 'post-launch' && !project.postLaunchReviewComplete`. Amber info banner with "Complete Post-Launch Review" CTA button.

- [ ] **Step 2: Build PostLaunchReviewForm**

React Hook Form + Zod. Projected vs. actual side-by-side inputs for revenue, cost, dates. Met-objectives radio. Lessons learned + retrospective textareas. Reviewer name (pre-populated from localStorage). Live variance cards.

- [ ] **Step 3: Wire into ProjectDetailView**

Show banner at top of detail view for post-launch projects. Form opens in a Dialog.

- [ ] **Step 4: Write component tests**

Test: banner shows for post-launch projects, form submission updates project flags, variance cards compute correctly.

---

### Task 5.6 — Value Realization Dashboard Section

**Model: sonnet**

**Files:**
- Create: `components/post-launch/ValueRealizationDashboard.tsx`
- Modify: `components/portfolio/PortfolioPageContent.tsx` (or equivalent portfolio page)

- [ ] **Step 1: Build ValueRealizationDashboard**

KPI cards: Hit Rate, Avg Revenue Variance, Avg Cost Variance, Reviews Completed. Table of launched projects with projected vs. actual revenue and variance badges.

- [ ] **Step 2: Wire into portfolio page**

Add as a section below existing portfolio content. Only visible when at least one post-launch review exists.

- [ ] **Step 3: Write component tests**

Test: renders correctly with 0 reviews (hidden), renders with reviews showing correct metrics.

---

### Task 5.7 — Demo Data Extensions

**Model: haiku**

**Files:**
- Modify: `data/demo-portfolio.ts`

- [ ] **Step 1: Add FPOM data to 3 demo projects**

- Robo-Picker: pessimistic=-500000, mostLikely=1112500, optimistic=3500000
- One high-uncertainty project: pessimistic=-2000000, mostLikely=200000, optimistic=8000000
- One all-positive project: pessimistic=100000, mostLikely=800000, optimistic=2000000

Compute and cache rov, successFactor, possibilisticMean.

- [ ] **Step 2: Add StoredMonteCarlo summaries to 2 demo projects**

Pre-computed summary stats (P10/P50/P90/mean/probabilityPositive) — no raw samples.

- [ ] **Step 3: Add one PostLaunchReview for a completed demo project**

If a demo project is in 'post-launch' stage, add a completed review with actuals vs. projections.

- [ ] **Step 4: Verify build passes**

Run: `npm run build`

---

### Task 5.8 — Combined ECV + FPOM Display on Project Detail

**Model: haiku**

**Files:**
- Modify: `components/pipeline/ProjectDetailView.tsx`

- [ ] **Step 1: Add combined ECV/FPOM cards**

When both ECV and FPOM are computed for a project, show side-by-side cards in the financials section:
- ECV card (existing) + ROV card (new)
- If success factor < 50% and ECV > 0: amber warning "High ECV with significant downside risk"
- Possibilistic disclaimer on success factor display

---

## BUILD GATE 5 (FINAL)

Run full verification:
```bash
npx tsc --noEmit && npx vitest run && npm run build
```

All types compile, all tests pass (including new ones), production build succeeds.

---

## Execution Summary

| Layer | Tasks | Parallel Groups | Estimated LOC |
|-|-|-|-|
| 1: Types | 1.1, 1.2, 1.3 | All parallel | ~200 |
| 2: Lib | 2.1, 2.2, 2.3 | All parallel | ~300 |
| 3: Tests | 3.1, 3.2, 3.3 | All parallel | ~400 |
| 4: Store | 4.1, 4.2, 4.3 | 4.2↔4.3 sequential (index.ts) | ~300 |
| 5: UI | 5.1→5.2 sequential, 5.3-5.8 parallel | See ownership rules | ~800 |
| **Total** | **19 tasks** | | **~2000 LOC** |

Model routing: haiku for types/demo data (1.1, 1.2, 1.3, 5.4, 5.7, 5.8), sonnet for lib/store/UI (everything else). Opus for orchestration only.
