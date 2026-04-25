# PrismOS Phase 3 — Developer Specification v3.0

> Compiled 2026-03-26. Covers Phase 3: Valuation Models (v0.3.x).
> **Status (2026-04-25): Phase 3 features Shipped.** Phase 4 (Better Auth + Drizzle/libsql) also shipped.
> Phase 1 quick wins all shipped (incl. B-1 stage-gated canvas validation).
> Authoritative — supersedes any conflicting plan documents for Phase 3 scope.

---

## 1. Project Context

### 1.1 What's Already Built

PrismOS Phases 1+2+3+4 are shipped with 1278 tests passing as of 2026-04-25. Key Phase 3 precursors (now historical context):

| Precursor | Location | Status |
|-|-|-|
| Fuzzy Pay-Off calculator (standalone) | `lib/fuzzy-payoff.ts` | Shipped — 4-case triangular formula |
| FPOM types + Zod schemas | `types/fuzzy-payoff.ts` | Shipped — `FuzzyPayoffInputs`, `FuzzyPayoffResult`, `StoredFuzzyPayoff` |
| `ProjectFinancials.fuzzyPayoff` field | `types/prism-project.ts:283` | Exists — `StoredFuzzyPayoff` optional field, unused in project UI |
| Methodology hub FPOM calculator | `components/methodology/calculators/FuzzyPayoffCalculator.tsx` | Shipped — standalone SVG triangle viz |
| Post-launch fields on PrismProject | `types/prism-project.ts` | Exists — `actualLaunchDate`, `hitRateMet`, `postLaunchReviewComplete` |
| R&D metrics lib | `lib/rd-metrics.ts` | Shipped — `calculateHitRate`, `calculateKillRate`, etc. |
| Gate-specific ECV | `lib/financial-calculator.ts` | Shipped — 5 formulas dispatched by `gateNumber` |
| Financial modeling view | `components/financials/FinancialModelingView.tsx` | Shipped — ECV dashboard, cash flow table |
| Demo portfolio | `data/demo-portfolio.ts` | Shipped — Cooper case studies with Robo-Picker fixture |

### 1.2 Phase 3 Scope

Four features, ordered by dependency:

| # | Feature | Effort | Dependencies |
|-|-|-|-|
| F1 | Fuzzy Pay-Off full project integration | M | Existing FPOM lib + types |
| F2 | Monte Carlo simulation for ECV uncertainty | M | Existing ECV formulas |
| F3 | Scenario planning / portfolio optimizer | M | F1 + F2 (uses their outputs) |
| F4 | Post-launch value realization tracking | M | Existing post-launch fields |

**Not in scope**: Cross-project synergy matrix, BCG grid (roadmap Phase 3 stretch — deferred to Phase 4).

---

## 2. Feature Specifications

### 2.1 F1: Fuzzy Pay-Off Full Project Integration

**Goal**: Promote FPOM from standalone methodology calculator to per-project valuation tab alongside ECV. Show ROV, success factor, and uncertainty characterization per project.

#### 2.1.1 Data Model Changes

The `StoredFuzzyPayoff` type already exists in `types/fuzzy-payoff.ts` and is already an optional field on `ProjectFinancials`. No schema changes needed — only store actions and UI.

Extend `StoredFuzzyPayoff` with computed results for caching:

```typescript
// types/fuzzy-payoff.ts — extend StoredFuzzyPayoff
export const StoredFuzzyPayoffSchema = z.object({
  npvPessimistic: z.number(),
  npvMostLikely: z.number(),
  npvOptimistic: z.number(),
  computedAt: z.string(),
  // NEW — cached computed results
  rov: z.number().optional(),
  /** Maps to `positiveAreaFraction` from FuzzyPayoffResult. Named consistently here. */
  positiveAreaFraction: z.number().min(0).max(1).optional(),
  possibilisticMean: z.number().optional(),
});
```

**Naming note**: The existing `calculateFuzzyPayoff()` returns `positiveAreaFraction`. Cache uses the same name for consistency. UI labels it "Success Factor" for display but the field name is `positiveAreaFraction`.

#### 2.1.2 Store Actions

Add to `prism-financial-slice.ts`:

- `updateFuzzyPayoff(projectId: string, inputs: FuzzyPayoffInputs)` — computes via `calculateFuzzyPayoff()`, stores inputs + cached results on `project.financials.fuzzyPayoff`, then **calls `calculateAllFinancials()`** to re-derive ECV/PI (required by slice architecture)
- `clearFuzzyPayoff(projectId: string)` — removes FPOM data, calls `calculateAllFinancials()` + `saveProjectsToStorage()`

**CRITICAL**: All financial slice mutations must call `calculateAllFinancials()` — this is the established pattern in `prism-financial-slice.ts`. Skipping it leaves ECV/PI stale.

#### 2.1.3 UI: FPOM Tab in Financial Modeling View

Add a "Fuzzy Pay-Off" tab to `FinancialModelingView.tsx` (alongside existing ECV dashboard):

1. **Input form**: 3 number inputs (pessimistic/most-likely/optimistic NPV) — pre-populate from ECV if available (pessimistic = ECV × 0.5, most-likely = ECV, optimistic = ECV × 2.0 as starting suggestion)
2. **Triangle visualization**: Reuse SVG pattern from `FuzzyPayoffCalculator.tsx` — triangular distribution with zero-crossing line, positive area shaded green, negative red
3. **Results cards**: ROV ($), Success Factor (%), Possibilistic Mean ($), α (downside spread), β (upside spread)
4. **Uncertainty flag**: If success factor < 50%, show amber warning badge: "High uncertainty — more than half of possible outcomes are negative"
5. **Save button**: Persists to `project.financials.fuzzyPayoff`

#### 2.1.4 UI: Combined ECV + FPOM View

On the project detail financials section, when both ECV and FPOM are computed:

- Show side-by-side cards: ECV (gate-specific ranking value) | ROV (uncertainty-adjusted option value)
- If FPOM success factor < 50% but ECV is high: "⚠ High ECV with significant downside risk — review scenario assumptions"
- Success factor displayed with possibilistic disclaimer: "This is a possibilistic measure of favorable outcomes, not a classical probability."

#### 2.1.5 Demo Data

Add FPOM inputs to 3 demo projects in `demo-portfolio.ts`:
- Robo-Picker: pessimistic = -$500K, most-likely = $1.1M, optimistic = $3.5M
- One high-uncertainty project: pessimistic = -$2M, most-likely = $200K, optimistic = $8M
- One all-positive project: pessimistic = $100K, most-likely = $800K, optimistic = $2M

---

### 2.2 F2: Monte Carlo Simulation for ECV Uncertainty

**Goal**: Run N simulations sampling probability inputs from configured distributions instead of point estimates. Output: ECV distribution histogram with P10/P50/P90 confidence intervals.

#### 2.2.1 Why

Cooper himself acknowledges that single-point probability estimates (Ps, Pc, Pt) at Gates 1-2 are "notoriously unreliable." Monte Carlo replaces single-point estimates with distributions, producing a range of possible ECVs rather than one number.

#### 2.2.2 Data Model

New type file `types/monte-carlo.ts`:

```typescript
export const DistributionConfigSchema = z.object({
  type: z.enum(['triangular', 'uniform']),
  min: z.number().min(0).max(1),
  mode: z.number().min(0).max(1).optional(), // only for triangular
  max: z.number().min(0).max(1),
}).refine(d => d.min <= d.max, { message: 'min must be <= max' })
  .refine(d => d.type !== 'triangular' || (d.mode !== undefined && d.mode >= d.min && d.mode <= d.max), {
    message: 'triangular mode must be between min and max',
  });
export type DistributionConfig = z.infer<typeof DistributionConfigSchema>;

export const MonteCarloConfigSchema = z.object({
  /** Number of simulation runs. Default 10,000. Max 100,000. */
  iterations: z.number().int().min(100).max(100_000).default(10_000),
  /** Distribution for Pc (commercial success probability). */
  pcDistribution: DistributionConfigSchema,
  /** Distribution for Pd (development success probability). */
  pdDistribution: DistributionConfigSchema,
  /** Distribution for Pv (validation success probability). */
  pvDistribution: DistributionConfigSchema,
  /** Distribution for Pf (feasibility probability). Only used at Gate 2. */
  pfDistribution: DistributionConfigSchema.optional(),
  /** Optional: distribution for sale value S (allow NPV uncertainty too). */
  saleValueDistribution: z.object({
    type: z.enum(['triangular', 'uniform']),
    min: z.number(),
    mode: z.number().optional(),
    max: z.number(),
  }).optional(),
});
export type MonteCarloConfig = z.infer<typeof MonteCarloConfigSchema>;

export const MonteCarloResultSchema = z.object({
  /** Array of simulated ECV values. */
  ecvSamples: z.array(z.number()),
  /** Histogram bin edges and counts for visualization. */
  histogram: z.array(z.object({
    binStart: z.number(),
    binEnd: z.number(),
    count: z.number(),
  })),
  /** Key percentiles. */
  p10: z.number(),
  p25: z.number(),
  p50: z.number(),
  p75: z.number(),
  p90: z.number(),
  mean: z.number(),
  stdDev: z.number(),
  /** Fraction of simulations where ECV > 0. */
  probabilityPositive: z.number().min(0).max(1),
  iterations: z.number(),
  computedAt: z.string(),
});
export type MonteCarloResult = z.infer<typeof MonteCarloResultSchema>;

/** Stored on the project — config + summary results (not raw samples). */
export const StoredMonteCarloSchema = z.object({
  config: MonteCarloConfigSchema,
  p10: z.number(),
  p50: z.number(),
  p90: z.number(),
  mean: z.number(),
  probabilityPositive: z.number().min(0).max(1),
  computedAt: z.string(),
});
export type StoredMonteCarlo = z.infer<typeof StoredMonteCarloSchema>;
```

Add to `PrismProject.financials`:

```typescript
monteCarlo?: StoredMonteCarlo;
```

#### 2.2.3 Simulation Engine

New file `lib/monte-carlo.ts`:

- `sampleDistribution(config: DistributionConfig): number` — sample one value from triangular or uniform
- `runMonteCarloEcv(gateNumber: number, financials: ProjectFinancials, config: MonteCarloConfig): MonteCarloResult` — main simulation loop
- `buildHistogram(samples: number[], binCount?: number): HistogramBin[]` — bin raw samples for viz
- `percentile(sorted: number[], p: number): number` — P10/P50/P90 extraction

**Triangular distribution sampling** (inverse CDF method):
```
U ~ Uniform(0, 1)
if U < (mode - min) / (max - min):
  X = min + sqrt(U * (max - min) * (mode - min))
else:
  X = max - sqrt((1 - U) * (max - min) * (max - mode))
```

**IMPORTANT — independent sampling assumption**: Pc, Pd, Pv are sampled independently. In reality these probabilities may be positively correlated (a technically weak project often has correlated low Pd AND Pv). Independent sampling slightly overestimates variance. This is an acceptable simplification for the Cooper ECV framework — document in `lib/monte-carlo.ts` JSDoc. **Never sample Ps directly** — always derive Pt = Pd × Pv, then Ps = Pc × Pt within each iteration per Cooper's probability decomposition.

**Performance**: 10K iterations of simple arithmetic is <50ms on modern hardware — no Web Worker needed for default config. For 100K iterations, chunk in 10K batches with `setTimeout(0)` to avoid blocking UI. Document the chunking approach in the lib file.

#### 2.2.4 UI: Monte Carlo Tab

Add "Monte Carlo" tab to financial modeling view:

1. **Distribution config form**: For each probability input (Pc, Pd, Pv, optionally Pf at Gate 2), show:
   - Distribution type toggle: Triangular | Uniform
   - Min/Max inputs (default: point estimate ± 0.15, clamped to [0, 1])
   - Mode input for triangular (default: current point estimate)
   - Visual mini-distribution preview (small SVG, 60×30px)
2. **Run button**: "Run 10,000 Simulations" — shows progress indicator during computation
3. **Results**:
   - Histogram (Recharts BarChart — 30 bins, gray bars, P10/P50/P90 vertical reference lines in amber/navy/amber)
   - Summary cards: P10, P50 (median), P90, Mean, Std Dev, P(ECV > 0)
   - Interpretation text: "There is a 90% chance the ECV exceeds [P10 value]"
4. **Save button**: Persists config + summary to `project.financials.monteCarlo`

#### 2.2.5 Demo Data

Pre-compute Monte Carlo results for Robo-Picker and 1 other demo project. Store only summary (`StoredMonteCarlo`), not raw samples.

---

### 2.3 F3: Scenario Planning / Portfolio Optimizer

**Goal**: "What-if" sandbox where users toggle projects on/off and see portfolio metrics update live. Plus a greedy optimizer that finds the best project subset within a resource constraint.

#### 2.3.1 Data Model

New type file `types/scenario.ts`:

```typescript
export const ScenarioSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Project IDs included in this scenario. */
  includedProjectIds: z.array(z.string()),
  /** Resource capacity constraint (dollars or FTEs). */
  resourceConstraint: z.number().min(0).optional(),
  resourceUnit: z.enum(['dollars', 'person-days']).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Scenario = z.infer<typeof ScenarioSchema>;

export const ScenarioResultSchema = z.object({
  /** Aggregate ECV of included projects. */
  totalEcv: z.number(),
  /** Aggregate resources remaining for included projects. */
  totalResources: z.number(),
  /** Portfolio-level PI (total ECV / total resources). */
  portfolioPi: z.number().nullable(),
  /** Innovation type balance: { incremental: N, adjacent: N, transformational: N }. */
  innovationBalance: z.record(z.string(), z.number()),
  /** Number of active projects in scenario. */
  projectCount: z.number(),
  /** Projects excluded from baseline. */
  excludedProjectIds: z.array(z.string()),
  /** If FPOM data available: aggregate ROV, weighted success factor. */
  aggregateRov: z.number().nullable(),
  weightedSuccessFactor: z.number().nullable(),
});
export type ScenarioResult = z.infer<typeof ScenarioResultSchema>;

export const ScenarioDeltaSchema = z.object({
  deltaEcv: z.number(),
  deltaPi: z.number().nullable(),
  deltaProjectCount: z.number(),
  deltaResources: z.number(),
  deltaRov: z.number().nullable(),
});
export type ScenarioDelta = z.infer<typeof ScenarioDeltaSchema>;
```

#### 2.3.2 Scenario Engine

New file `lib/scenario-engine.ts`:

- `calculateScenarioResult(projects: PrismProject[], includedIds: string[]): ScenarioResult` — compute aggregate metrics for a project subset
- `optimizePortfolio(projects: PrismProject[], resourceConstraint: number): string[]` — greedy optimizer: sort by PI descending, include projects until resource constraint exhausted
- `compareScenarios(baseline: ScenarioResult, scenario: ScenarioResult): ScenarioDelta` — diff two scenario results (delta ECV, delta PI, balance shift)

**Greedy optimizer algorithm**:
1. Filter to active projects with valid ECV and resourcesRemaining > 0
2. Sort by PI = ECV / resourcesRemaining descending
3. Iterate: include project if cumulative resources ≤ constraint
4. Return included project IDs

This is a 0-1 knapsack approximation. Greedy-by-PI is the Cooper-recommended approach (PI is explicitly designed for portfolio ranking). No LP solver needed.

**Non-optimality caveat**: Greedy-by-PI can miss the true optimum when project resource sizes are heterogeneous (e.g., one high-PI project consumes 90% of budget, leaving capacity wasted). After greedy selection, do a **fill pass**: iterate remaining projects by PI and include any that fit in remaining capacity. Document this caveat in `lib/scenario-engine.ts` JSDoc. If resource utilization < 80% after optimization, show a UI hint: "Consider reviewing excluded projects — some smaller projects may fit within remaining capacity."

#### 2.3.3 Store

New slice `store/scenario-slice.ts`:

- `scenarios: Scenario[]` — persisted to `prismos-scenarios`
- `createScenario(name: string): Scenario`
- `updateScenario(id: string, updates: Partial<Scenario>): void`
- `deleteScenario(id: string): void`
- `toggleProjectInScenario(scenarioId: string, projectId: string): void`

#### 2.3.4 UI: Scenario Sandbox Page

New route: `/scenarios` (sidebar link under Portfolio section).

**Layout**: Two-column — left panel (project checklist + optimizer), right panel (live metrics).

**Left panel**:
1. Scenario name input + save/load dropdown for saved scenarios
2. Project checklist: all active projects listed with checkboxes, grouped by innovation type
3. "Optimize" button: prompts for resource constraint, then auto-selects optimal subset
4. "Compare to Baseline" toggle: baseline = all active projects

**Right panel** (updates live on checkbox toggle):
1. KPI cards: Total ECV, Portfolio PI, Project Count, Resource Utilization
2. Innovation balance bar chart (target vs. scenario actual)
3. Delta badges vs. baseline: "+$2.1M ECV" / "-3 projects" / "PI +0.4"
4. If FPOM data available on included projects: Aggregate ROV card, weighted success factor

**Interaction**: Toggling a project checkbox instantly recalculates the right panel via `useMemo`. No debounce needed (pure arithmetic over small arrays).

---

### 2.4 F4: Post-Launch Value Realization Tracking

**Goal**: Structured post-launch review module. Compare actual revenue/costs against the Investment Case (ECV projections). Feed lessons learned into portfolio metrics.

#### 2.4.1 Data Model

New type file `types/post-launch-review.ts`:

```typescript
export const PostLaunchReviewSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  /** Actual revenue in first 12 months post-launch. */
  actualRevenue12m: z.number().optional(),
  /** Projected revenue from the Investment Case. */
  projectedRevenue12m: z.number().optional(),
  /** Actual total development cost. */
  actualTotalCost: z.number().optional(),
  /** Projected total cost from the Investment Case. */
  projectedTotalCost: z.number().optional(),
  /** Actual launch date vs. target. */
  actualLaunchDate: z.string().optional(),
  targetLaunchDate: z.string().optional(),
  /** Did the project meet its financial objectives? */
  metFinancialObjectives: z.boolean(),
  /** Qualitative assessment. */
  lessonsLearned: z.string().optional(),
  /** What would you do differently? */
  retrospectiveNotes: z.string().optional(),
  /** Team accountability: did the team deliver what they promised? */
  teamDeliveredAsPromised: z.boolean().optional(),
  /** ECV at the gate where the Investment Case was approved (typically Gate 3).
   * Captures the approved baseline for variance comparison — not a floating projection. */
  gateApprovedEcv: z.number().optional(),
  /** Gate number at which the Investment Case was approved. */
  gateApprovedAt: z.number().int().min(1).max(5).optional(),
  /** Tags for categorizing lessons (e.g., 'market-sizing', 'cost-estimation', 'timeline'). */
  lessonTags: z.array(z.string()).optional(),
  /** Reviewer name. */
  reviewedBy: z.string(),
  reviewedAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type PostLaunchReview = z.infer<typeof PostLaunchReviewSchema>;
```

#### 2.4.2 Store

New slice `store/post-launch-review-slice.ts`:

- `postLaunchReviews: PostLaunchReview[]` — persisted to `prismos-post-launch-reviews`
- `addPostLaunchReview(review: PostLaunchReview): void`
- `updatePostLaunchReview(id: string, updates: Partial<PostLaunchReview>): void`
- `deletePostLaunchReview(id: string): void`

When a review is submitted:
1. Set `project.postLaunchReviewComplete = true` on the parent project
2. Set `project.hitRateMet = review.metFinancialObjectives`
3. These propagate to `calculateHitRate()` in `lib/rd-metrics.ts` — already wired

#### 2.4.3 Metrics Library

New file `lib/value-realization.ts`:

- `calculateRevenueVariance(actual: number, projected: number): { variance: number; variancePercent: number | null }` — simple delta. **Zero guard**: if `projected === 0`, return `variancePercent: null`
- `calculateCostVariance(actual: number, projected: number): { variance: number; variancePercent: number | null }` — **Zero guard**: if `projected === 0`, return `variancePercent: null`
- `calculateTimeVariance(actualDate: string, targetDate: string): { daysDelta: number; onTime: boolean }`
- `calculatePortfolioRealization(reviews: PostLaunchReview[]): { avgRevenueVariance: number; avgCostVariance: number; hitRate: number; reviewCount: number }` — aggregate post-launch metrics

#### 2.4.4 UI: Post-Launch Review Form

Appears on project detail view when `project.stage === 'post-launch'`:

1. **Banner**: "This project has launched. Complete a post-launch review to track value realization." (shown when `postLaunchReviewComplete !== true`)
2. **Review form** (React Hook Form + Zod):
   - Projected vs. Actual revenue (side-by-side number inputs)
   - Projected vs. Actual cost (side-by-side)
   - Target vs. Actual launch date (side-by-side date inputs)
   - "Met financial objectives?" — Yes/No radio (required)
   - "Team delivered as promised?" — Yes/No radio
   - Lessons learned (textarea)
   - Retrospective notes (textarea)
   - Reviewer name (text, pre-populated from localStorage `prismos-reviewer-name`)
3. **Variance cards** (computed live as user fills in actuals):
   - Revenue variance: +X% / -X% with green/red color+icon
   - Cost variance: +X% / -X% (over budget = red)
   - Time variance: X days early/late
4. **Submit**: Saves review, sets `postLaunchReviewComplete` and `hitRateMet` on project

#### 2.4.5 UI: Portfolio Value Realization Dashboard

Add a "Value Realization" section to the Portfolio dashboard (`/portfolio` page):

- KPI cards: Hit Rate (% meeting objectives), Avg Revenue Variance, Avg Cost Variance, Reviews Completed
- Table: launched projects with projected vs. actual revenue, variance %, status badge

---

## 3. Technical Architecture

### 3.1 File Plan

**New files:**

| File | Responsibility |
|-|-|
| `types/monte-carlo.ts` | MC config, result, stored summary schemas |
| `types/scenario.ts` | Scenario + ScenarioResult schemas |
| `types/post-launch-review.ts` | PostLaunchReview schema |
| `lib/monte-carlo.ts` | Simulation engine + histogram + percentiles |
| `lib/scenario-engine.ts` | Scenario calculator + greedy optimizer |
| `lib/value-realization.ts` | Post-launch variance calculations |
| `lib/__tests__/monte-carlo.test.ts` | MC engine tests |
| `lib/__tests__/scenario-engine.test.ts` | Scenario engine tests |
| `lib/__tests__/value-realization.test.ts` | Value realization tests |
| `store/scenario-slice.ts` | Scenario CRUD + persistence |
| `store/post-launch-review-slice.ts` | Post-launch review CRUD |
| `components/financials/FuzzyPayoffTab.tsx` | FPOM tab in financial view |
| `components/financials/MonteCarloTab.tsx` | MC simulation tab |
| `components/financials/MonteCarloHistogram.tsx` | Recharts histogram viz |
| `components/financials/DistributionConfigForm.tsx` | MC distribution inputs |
| `components/scenarios/ScenarioPageContent.tsx` | Scenario sandbox page |
| `components/scenarios/ScenarioProjectList.tsx` | Project checklist |
| `components/scenarios/ScenarioMetrics.tsx` | Live metrics panel |
| `components/post-launch/PostLaunchReviewForm.tsx` | Review form |
| `components/post-launch/PostLaunchBanner.tsx` | "Complete review" banner |
| `components/post-launch/ValueRealizationDashboard.tsx` | Portfolio-level dashboard |
| `app/scenarios/page.tsx` | Scenario sandbox route |

**Modified files:**

| File | Changes |
|-|-|
| `types/fuzzy-payoff.ts` | Extend `StoredFuzzyPayoff` with cached results |
| `types/prism-project.ts` | Add `monteCarlo?: StoredMonteCarlo` to `ProjectFinancials` |
| `store/prism-financial-slice.ts` | Add `updateFuzzyPayoff`, `updateMonteCarlo` actions |
| `store/index.ts` | Register new slices |
| `components/financials/FinancialModelingView.tsx` | Add FPOM + MC tabs |
| `components/pipeline/ProjectDetailView.tsx` | Add post-launch review banner + combined ECV/FPOM cards |
| `components/shared/AppShell.tsx` | Add Scenarios to sidebar nav |
| `components/portfolio/PortfolioPageContent.tsx` | Add Value Realization section |
| `data/demo-portfolio.ts` | Add FPOM + MC demo data to 3 projects |

### 3.2 Performance Considerations

- **Monte Carlo**: 10K iterations of ECV arithmetic = ~20ms. No Web Worker for default. For 100K, chunk in 10K batches via `setTimeout(0)`.
- **Scenario recalculation**: Pure arithmetic over project array — instant for <1000 projects.
- **Histogram rendering**: 30 bins max. Recharts BarChart handles this trivially.
- **Storage**: Only summary stats stored per project, not raw MC samples. ~200 bytes per StoredMonteCarlo.

### 3.3 Testing Strategy

| Target | Coverage | Notes |
|-|-|-|
| `lib/monte-carlo.ts` | 100% | Distribution sampling, percentile extraction, edge cases |
| `lib/scenario-engine.ts` | 100% | Greedy optimizer, empty portfolio, single project |
| `lib/value-realization.ts` | 100% | Variance calculations, zero-division guards |
| `store/scenario-slice.ts` | 85% | CRUD + toggle + persistence |
| `store/post-launch-review-slice.ts` | 85% | CRUD + project flag updates |
| Components | 70% | Form interactions, live recalculation, banner display |

**Fixture**: Extend Robo-Picker with FPOM + MC data for regression testing.

---

## 4. UX Principles

1. **Progressive disclosure**: FPOM and MC are advanced features. Show them as tabs within the existing financial modeling view, not as separate pages. Users who don't need them never see them.
2. **ECV remains primary**: Cooper's ECV is the ranking metric. FPOM and MC provide supplementary uncertainty information — they don't replace ECV for portfolio ranking.
3. **No sliders**: All probability distribution config uses number inputs with discrete step buttons, per CLAUDE.md.
4. **Possibilistic ≠ probabilistic**: Every success factor display carries the possibilistic disclaimer. Never present FPOM's positive-area fraction as a "probability of success."
5. **Scenario sandbox is non-destructive**: Toggling projects in a scenario never changes the real portfolio. All changes are scoped to the scenario object.

---

## 5. References

- Collan, M., Fullér, R., Mezei, J. (2009). "A Fuzzy Pay-Off Method for Real Option Valuation." JAMS Article 238196.
- Collan, M. (2014). "Pay-Off Method: Real option valuation, possibilistic mean, success ratio." LUT lecture slides.
- Hassanzadeh, F., Collan, M., Modarres, M. (2012). "A Practical Approach to R&D Portfolio Selection Using the Fuzzy Pay-Off Method." IEEE Trans. Fuzzy Systems, 20(4), 615–622.
- Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
- Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
