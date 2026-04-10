> **Historical document (Phase 2 prompts).** File paths below use `src/`
> prefixes that no longer exist — PrismOS code lives at the repo root.
> Auth references (Clerk) and persistence references (Turso) replaced by
> Better Auth and Drizzle/libsql in Phase 4.

# PrismOS Phase 2 — Implementation Prompt Plan

> Layer-ordered implementation prompts for Phase 2 (Portfolio Analytics, v0.2.x).
> Each prompt is a standalone unit for copy-paste into a coding agent.
> Execute layers in order; within a layer, parallel execution is safe unless noted.
>
> **Prerequisites**: Phase 1 quick wins (gridlock alert, kill rate, hit rate, Portfolio-on-a-Page, fuzzy calculator
> as methodology-hub stub, on-time gate rate) should be complete or in-flight. This plan assumes
> `types/prism-project.ts` has `technologyNewness`, `marketNewness`, `targetLaunchDate` (already exists),
> `actualLaunchDate`, `projectedGateDates`, `postLaunchReviewComplete`, `actualCostByStage`,
> and `plannedCostByStage` fields. Prompts 1.x add/confirm these fields before any UI work begins.
> Note: `targetLaunchDate` is already in the type; `plannedCostByStage`, `actualCostByStage`,
> `technologyNewness`, `marketNewness`, `projectedGateDates`, `postLaunchReviewComplete`,
> and `actualLaunchDate` are Phase 2 planned fields not yet in the type system — Prompt 1.x adds them.
>
> **Stack reference**: Next.js 15 App Router · TypeScript strict · Zustand 5 + Immer · shadcn/ui +
> Tailwind 3 · Recharts 3 (all charts; visx deferred to Phase 3) · Zod 3.x
> (NOT v4) · React Hook Form · Vitest + vitest-axe · Lucide React icons · Sonner toasts.
>
> **Coding rules (from CLAUDE.md)**:
> - No `as any`, no `@ts-ignore` outside tests
> - Every Cooper formula function needs a `@see` JSDoc citation
> - Never encode status with color alone — always color + icon
> - Scoring inputs use discrete button groups, never sliders
> - `PI = ECV / resourcesRemaining` (remaining investment, not total)
> - Use `vitest-axe` (NOT jest-axe) for accessibility assertions
> - Zustand mutations via Immer; selectors use `shallow`
> - persist via Zustand slice + localStorage helpers in store/prism-storage.ts

---

## File Ownership Rules

These files are modified by multiple prompts. Only ONE prompt may run at a time for each file. Prompts that share a file MUST run sequentially, not in parallel.

| Hot File | Owned By Prompts | Constraint |
|-|-|-|
| `types/prism-project.ts` | 1.1, 1.4 | Sequential within Layer 1 |
| `types/gate-review.ts` | 1.3 | New file — single owner, safe to parallelize |
| `components/pipeline/ProjectDetailView.tsx` | 5.5 (budget), 5.6 (TTM), 5.7 (gate review) | Sequential |
| `components/prism/PrismScoringView.tsx` | Already complete — no Phase 2 changes |
| `components/dashboard/PrismDashboard.tsx` | 5.1 (KPI cards) | Single owner |
| `lib/portfolio-analytics.ts` | 2.1 (metrics), 2.3 (gridlock) | Sequential |
| `store/portfolio-slice.ts` | 4.1 (analytics extensions) | Single owner |
| `store/prism-project-slice.ts` | 4.3 (budget tracking) | Single owner |

### Safe Parallel Groups
- Layer 2 prompts 2.2 (Fuzzy), 2.4 (TTM), 2.5 (Budget), 2.6 (Risk Matrix) are in separate files — safe to parallelize
- Layer 4 prompt 4.2 creates a NEW file `store/gate-review-slice.ts` — safe to run in parallel with 4.1 or 4.3
- Layer 5 prompts 5.2 (Portfolio table), 5.3 (Fuzzy calc), 5.4 (Risk Matrix), 5.8 (R&D Intensity) create NEW files — safe to parallelize

---

## Layer 1: Data & Types

> These prompts extend existing Zod schemas in `types/`. Run all five before any Layer 2 work.
> Layer 1 prompts that create NEW type files (1.2, 1.3, 1.5) are parallel-safe. Prompts that modify existing types (1.1, 1.4) must run sequentially.

---

### Prompt 1.1 — R&D Metrics Types

**Model: haiku**

```
You are adding R&D metrics types to the PrismOS codebase. Tech stack: Next.js 15,
TypeScript strict, Zod 3.x (NOT v4). No `as any`, no `@ts-ignore`.

File to modify: `types/prism-project.ts`

Add these fields to `PrismProjectSchema` (the main project Zod schema) and the
`PrismProject` interface. All fields are optional so existing data stays valid:

1. `targetLaunchDate?: string` — ISO date string. Target launch date set at project intake. **Already exists in `types/prism-project.ts` — confirm presence only, do not re-add.**
2. `actualLaunchDate?: string` — ISO date string. Recorded when project reaches 'post-launch' stage.
3. `projectedGateDates?: Partial<Record<1 | 2 | 3 | 4 | 5, string>>` — Map of gate number to
   projected date. Schema: `z.record(z.string()).optional()` (Zod doesn't support number keys in
   Record directly; store as string keys "1"–"5" in JSON, cast in lib functions).
4. `hitRateMet?: boolean` — Whether the project met its financial objectives post-launch.
   Populated by user at post-launch review. Requires `postLaunchReviewComplete: true`.
5. `postLaunchReviewComplete?: boolean` — Flag set when post-launch review is filed.
   Already may exist; confirm it is present or add it.

Also create a new file `types/rd-metrics.ts` with:

```typescript
import { z } from 'zod';

/** Portfolio-level R&D performance metrics. Computed by lib/rd-metrics.ts. */
export const RdMetricsSchema = z.object({
  killRate: z.number().min(0).max(1),          // fraction killed before commercialization
  hitRate: z.number().min(0).max(1).nullable(), // fraction of launched projects meeting objectives; null if no launched projects
  onTimeGateRate: z.number().min(0).max(1).nullable(), // fraction of gates reached on time; null if no projected dates set
  cycleTime: z.number().nullable(),            // median days from discovery to launch for completed projects
  rdIntensity: z.number().nullable(),          // R&D spend / revenue; null until portfolioRevenue set in settings
  activeCount: z.number().int(),
  killedCount: z.number().int(),
  launchedCount: z.number().int(),
});
export type RdMetrics = z.infer<typeof RdMetricsSchema>;
```

Do not modify any existing fields or imports. Run `npm run build` — zero TypeScript errors.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 1.2 — Fuzzy Pay-Off Types

**Model: haiku**

```
You are adding Fuzzy Pay-Off Method types to PrismOS. Tech stack: TypeScript strict,
Zod 3.x (NOT v4). No `as any`.

Create a new file `types/fuzzy-payoff.ts`:

```typescript
import { z } from 'zod';

/**
 * Inputs for the triangular Fuzzy Pay-Off Method calculator.
 * @see Collan, M., Fullér, R., Mezei, J. (2009). "A Fuzzy Pay-Off Method for Real Option
 *      Valuation." Journal of Applied Mathematics and Decision Sciences, Article 238196.
 * @see Hassanzadeh, F., Collan, M., Modarres, M. (2012). "A Practical Approach to R&D
 *      Portfolio Selection Using the Fuzzy Pay-Off Method." IEEE Trans. Fuzzy Systems, 20(4).
 */
export const FuzzyPayoffInputsSchema = z.object({
  npvPessimistic: z.number(),               // Minimum scenario NPV (may be negative)
  npvMostLikely: z.number(),                // Peak of triangular distribution (center `a`)
  npvOptimistic: z.number(),                // Maximum scenario NPV
}).refine(d => d.npvPessimistic <= d.npvMostLikely, {
  message: 'Pessimistic NPV must be ≤ most-likely NPV',
  path: ['npvPessimistic'],
}).refine(d => d.npvMostLikely <= d.npvOptimistic, {
  message: 'Most-likely NPV must be ≤ optimistic NPV',
  path: ['npvOptimistic'],
});
export type FuzzyPayoffInputs = z.infer<typeof FuzzyPayoffInputsSchema>;

/** Computed outputs from the Fuzzy Pay-Off Method. */
export const FuzzyPayoffResultSchema = z.object({
  alpha: z.number(),             // Left spread: npvMostLikely − npvPessimistic
  beta: z.number(),              // Right spread: npvOptimistic − npvMostLikely
  positiveAreaFraction: z.number().min(0).max(1), // Success factor (possibilistic, NOT probabilistic)
  possibilisticMeanPositive: z.number(), // E(A+): mean of positive-outcome portion
  possibilisticMean: z.number(),         // E(A): overall center of gravity = a + (beta − alpha)/6
  rov: z.number(),               // Real Option Value = positiveAreaFraction × possibilisticMeanPositive
  case: z.enum(['all-positive', 'straddle-a-positive', 'straddle-a-negative', 'all-negative']),
});
export type FuzzyPayoffResult = z.infer<typeof FuzzyPayoffResultSchema>;

/**
 * Optional stored fuzzy payoff data on a project's financials.
 * When present, the project detail view shows FPOM alongside ECV.
 */
export const StoredFuzzyPayoffSchema = FuzzyPayoffInputsSchema.extend({
  computedAt: z.string(), // ISO date string
});
export type StoredFuzzyPayoff = z.infer<typeof StoredFuzzyPayoffSchema>;
```

Also add `fuzzyPayoff?: StoredFuzzyPayoff` as an optional field to `PrismProjectFinancials`
(or equivalent financials type) in `types/prism-project.ts`. Import `StoredFuzzyPayoffSchema`
from `./fuzzy-payoff`.

Run `npm run build` — zero TypeScript errors.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 1.3 — Gate Review Types

**Model: haiku**

```
You are adding formal gate review record types to PrismOS. Tech stack: TypeScript strict,
Zod 3.x (NOT v4). No `as any`.

Create a new file `types/gate-review.ts`:

```typescript
import { z } from 'zod';

/**
 * A formal gate review record — minutes, attendees, deliverable checklist, and Go/Kill decision.
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA Ch. 8.
 */
export const GateReviewAttendeeSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  role: z.string().min(1),       // e.g. "Portfolio Board Chair", "PLMT Member"
  signedOff: z.boolean().default(false),
});
export type GateReviewAttendee = z.infer<typeof GateReviewAttendeeSchema>;

export const GateDeliverableSchema = z.object({
  id: z.string(),
  label: z.string().min(1),      // e.g. "Voice-of-Customer study", "Business case"
  required: z.boolean(),
  complete: z.boolean().default(false),
});
export type GateDeliverable = z.infer<typeof GateDeliverableSchema>;

export const GateReviewDecisionSchema = z.enum(['go', 'kill', 'hold', 'recycle']);
export type GateReviewDecision = z.infer<typeof GateReviewDecisionSchema>;

export const GateReviewRecordSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  gateNumber: z.number().int().min(1).max(5),
  reviewDate: z.string(),        // ISO date string
  attendees: z.array(GateReviewAttendeeSchema).default([]),
  deliverables: z.array(GateDeliverableSchema).default([]),
  decision: GateReviewDecisionSchema,
  rationale: z.string().min(1),  // Explicit Go/Kill rationale — required field
  minutesSummary: z.string().optional(), // Free-text meeting notes
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type GateReviewRecord = z.infer<typeof GateReviewRecordSchema>;
```

Default deliverable sets per gate (defined as a constant — no Zod schema needed):
- Gate 1: ["Preliminary market assessment", "Preliminary technical assessment"]
- Gate 2: ["Detailed market study (VoC)", "Detailed technical assessment", "Business case draft"]
- Gate 3: ["Full business case", "Project charter", "Resource plan", "Risk assessment"]
- Gate 4: ["Validated prototype", "Market launch plan", "Updated financial projections"]
- Gate 5: ["Launch readiness checklist", "Post-launch review plan"]

Export these as `DEFAULT_GATE_DELIVERABLES: Record<1|2|3|4|5, string[]>` from the same file.

Run `npm run build` — zero TypeScript errors.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 1.4 — Budget Tracking Types

**Model: haiku**

```
You are adding budget tracking types to PrismOS. Tech stack: TypeScript strict, Zod 3.x
(NOT v4). No `as any`.

File to modify: `types/prism-project.ts`

Locate the financials sub-object in `PrismProjectSchema` (likely `ProjectFinancials` or
embedded in the project schema). Add these fields — all optional so existing data is valid:

1. `plannedCostByStage?: Partial<Record<number, number>>` — planned spend per stage (Phase 2 planned field).
2. `actualCostByStage?: Partial<Record<number, number>>` — actual spend per stage (Phase 2 planned field).
3. `budgetVarianceNote?: string` — free-text note explaining variance; optional.

If a separate `ProjectFinancials` type/schema exists, add the fields there. If financials
are inline in `PrismProjectSchema`, add them inline.

Also create a new file `types/budget-tracking.ts`:

```typescript
import { z } from 'zod';

/** Computed budget variance summary for a single project. */
export const BudgetVarianceSummarySchema = z.object({
  projectId: z.string(),
  plannedCostByStage: z.number().nullable(),
  actualCostByStage: z.number().nullable(),
  varianceAbsolute: z.number().nullable(),   // actual − planned; negative = under budget
  variancePercent: z.number().nullable(),    // varianceAbsolute / plannedCostByStage × 100
  status: z.enum(['on-budget', 'over-budget', 'under-budget', 'no-data']),
});
export type BudgetVarianceSummary = z.infer<typeof BudgetVarianceSummarySchema>;

/**
 * Portfolio-level budget health rollup.
 * Cooper documents budget overruns as a leading kill signal.
 * @see Cooper, R.G. (2023). PDMA Ch. 1.
 */
export const PortfolioBudgetHealthSchema = z.object({
  totalPlanned: z.number(),
  totalActual: z.number(),
  overBudgetCount: z.number().int(),
  underBudgetCount: z.number().int(),
  onBudgetCount: z.number().int(),
  noDataCount: z.number().int(),
  portfolioVariancePercent: z.number().nullable(),
});
export type PortfolioBudgetHealth = z.infer<typeof PortfolioBudgetHealthSchema>;
```

Run `npm run build` — zero TypeScript errors.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 1.5 — Newness / Risk Matrix Types

**Model: haiku**

```
You are adding Newness/Risk Matrix types to PrismOS. Tech stack: TypeScript strict,
Zod 3.x (NOT v4). No `as any`.

File to modify: `types/prism-project.ts`

Add these two enum fields to `PrismProjectSchema` and the `PrismProject` interface.
Both are optional so existing projects are valid:

```typescript
export const TechnologyNewnessSchema = z.enum(['base', 'familiar', 'new']);
export type TechnologyNewness = z.infer<typeof TechnologyNewnessSchema>;

export const MarketNewnessSchema = z.enum(['base', 'familiar', 'new']);
export type MarketNewness = z.infer<typeof MarketNewnessSchema>;
```

Add to `PrismProjectSchema`:
- `technologyNewness?: TechnologyNewness`
- `marketNewness?: MarketNewness`

Labels for UI dropdowns:
- `base` → "Base / Existing" (no change from current technology/market)
- `familiar` → "Familiar / Adjacent" (minor step-out)
- `new` → "New to Firm" (significant step-out)

Then create a new file `types/newness-matrix.ts`:

```typescript
import { z } from 'zod';
import type { TechnologyNewness, MarketNewness } from './prism-project';

/**
 * Risk zone classification from the Roberts & Berry (1985) Newness/Familiarity Matrix.
 * 3×3 grid: Technology Newness × Market Newness.
 * @see Roberts, E.B. & Berry, C.A. (1985). "Entering new businesses." Sloan Management Review.
 * @see Cooper, R.G. (2023). PDMA Handbook Ch. 1, Fig. 1.4.
 */
export type RiskZone = 'low' | 'medium' | 'high' | 'very-high';

export interface NewnessMatrixCell {
  technologyNewness: TechnologyNewness;
  marketNewness: MarketNewness;
  riskZone: RiskZone;
  label: string; // human-readable risk label
}

/**
 * The 9-cell risk classification table.
 * Row = technologyNewness, Col = marketNewness.
 *
 * base×base → low; base×familiar → low; base×new → medium
 * familiar×base → low; familiar×familiar → medium; familiar×new → high
 * new×base → medium; new×familiar → high; new×new → very-high
 */
export const NEWNESS_MATRIX: NewnessMatrixCell[] = [
  { technologyNewness: 'base',     marketNewness: 'base',     riskZone: 'low',       label: 'Low Risk' },
  { technologyNewness: 'base',     marketNewness: 'familiar', riskZone: 'low',       label: 'Low Risk' },
  { technologyNewness: 'base',     marketNewness: 'new',      riskZone: 'medium',    label: 'Medium Risk' },
  { technologyNewness: 'familiar', marketNewness: 'base',     riskZone: 'low',       label: 'Low Risk' },
  { technologyNewness: 'familiar', marketNewness: 'familiar', riskZone: 'medium',    label: 'Medium Risk' },
  { technologyNewness: 'familiar', marketNewness: 'new',      riskZone: 'high',      label: 'High Risk' },
  { technologyNewness: 'new',      marketNewness: 'base',     riskZone: 'medium',    label: 'Medium Risk' },
  { technologyNewness: 'new',      marketNewness: 'familiar', riskZone: 'high',      label: 'High Risk' },
  { technologyNewness: 'new',      marketNewness: 'new',      riskZone: 'very-high', label: 'Very High Risk' },
];

export const RISK_ZONE_COLORS: Record<RiskZone, string> = {
  'low':       'hsl(142, 76%, 36%)',  // green
  'medium':    'hsl(43, 96%, 48%)',   // amber (primary accent, verify WCAG AA)
  'high':      'hsl(25, 95%, 53%)',   // orange
  'very-high': 'hsl(0, 84%, 53%)',    // red
};
```

Run `npm run build` — zero TypeScript errors.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

## Layer 2: Core Logic

> Pure functions in `lib/`. No React, no Zustand, no localStorage. Each file is
> independently unit-testable. Run all six before Layer 3 tests.

---

### Prompt 2.1 — R&D Metrics Calculators

**Model: sonnet**

```
You are implementing R&D metrics calculators as pure functions in PrismOS. Tech stack:
TypeScript strict. No side effects, no React/Zustand imports. Every Cooper formula must
have a @see JSDoc citation.

Create `lib/rd-metrics.ts`:

Import `PrismProject` from `types/prism-project` and `RdMetrics` from `types/rd-metrics`.

Implement and export these functions:

---

/**
 * Kill rate = killed projects / (killed + launched + active).
 * Cooper (2023, PDMA Ch. 1): best performers kill ~30-50% of projects; low kill rate = zombie portfolio.
 * "killed" = status 'killed'. Active = status 'active' | 'on-hold' | 'red-flag'.
 * Returns 0 if total is 0.
 * @see Cooper, R.G. (2023). PDMA Handbook Ch. 1, Table 1.1.
 */
export function calculateKillRate(projects: PrismProject[]): number

/**
 * Hit rate = launched projects with hitRateMet === true / all projects with
 * postLaunchReviewComplete === true.
 * Returns null if no reviews are complete (insufficient data).
 * @see Kerssens-van Drongelen, I. & Bilderbeek, J. (1999). R&D Management 29(1).
 */
export function calculateHitRate(projects: PrismProject[]): number | null

/**
 * On-time gate rate = gates reached on or before their projectedGateDate /
 * total gates with a projected date AND an actual decision record.
 *
 * Algorithm: for each active/completed project, for each gate number 1–5 where
 * `projectedGateDates[gate]` is set AND the project's `gateNumber >= gate` (meaning
 * the project has passed that gate), compare the project's `stageChangedAt` timestamp
 * or the gate decision date against the projected date.
 *
 * Because gate decision timestamps may not be available in all cases, use a simplified
 * heuristic: if the project has passed gate N and its `stageChangedAt` is set, compare
 * `stageChangedAt` vs `projectedGateDates[N]` for the most-recently passed gate only.
 * Return null if no projects have both fields set.
 * @see Cooper, R.G. (2023). PDMA Ch. 1; Kerssens-van Drongelen 1999.
 */
export function calculateOnTimeGateRate(projects: PrismProject[]): number | null

/**
 * R&D intensity = totalRdSpend / portfolioRevenue.
 * Industry benchmark for specialty chemicals/materials: typically 2–5%.
 * Returns null if portfolioRevenue is 0 or not provided.
 * @see Fu, W. et al. (2024). IJARBSS v14i1. ISO 56000:2020 §3.7.
 */
export function calculateRdIntensity(totalRdSpend: number, portfolioRevenue: number): number | null

/**
 * Median cycle time (days) from first stage entry to actualLaunchDate for
 * completed projects that have both fields set.
 * Returns null if no qualifying projects.
 * @see Kerssens-van Drongelen 1999; Cooper PDMA 2023.
 */
export function calculateMedianCycleTime(projects: PrismProject[]): number | null

/**
 * Convenience rollup: compute all RdMetrics from a project array + portfolio settings.
 * @param projects — full project array
 * @param portfolioRevenue — from settings; pass 0 if not configured
 * @param totalRdSpend — sum of actualCostByStage totals across active projects; caller computes
 */
export function calculateRdMetrics(
  projects: PrismProject[],
  portfolioRevenue: number,
  totalRdSpend: number,
): RdMetrics
```

All functions must handle empty arrays gracefully (return 0 or null, never throw).

Run `npm run build` — zero TypeScript errors.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 2.2 — Fuzzy Pay-Off Calculator

**Model: sonnet**

```
You are implementing the Fuzzy Pay-Off Method calculator as a pure function in PrismOS.
Tech stack: TypeScript strict. No side effects, no React/Zustand imports.

Create `lib/fuzzy-payoff.ts`:

Import `FuzzyPayoffInputs`, `FuzzyPayoffResult` from `types/fuzzy-payoff`.

Implement and export:

/**
 * Triangular Fuzzy Pay-Off Method (FPOM) real option calculator.
 *
 * Four cases based on the position of the triangular distribution relative to zero:
 *
 * Let a = npvMostLikely, α = a − npvPessimistic, β = npvOptimistic − a
 * (α and β are always ≥ 0 by schema validation)
 *
 * Case 1 — Entire distribution above zero: (a − α) > 0
 *   E(A+) = a + (β − α) / 6
 *   positiveAreaFraction = 1.0
 *
 * Case 2 — Straddles zero, a > 0: (a − α) ≤ 0 < a
 *   E(A+) = a + (β − α)/6 + (α − a)³ / (6 × α²)
 *   positiveAreaFraction = (area of triangle above zero) / (total triangle area)
 *   — use triangle geometry: left triangle base = a/(a+0), right base = β+a ...
 *     total area = (α + β) / 2 (unit-height triangle, height=1)
 *     positive area = total area − (negative area triangle with base = α−a, height = (α−a)/α)
 *
 * Case 3 — Straddles zero, a ≤ 0: a ≤ 0 < (a + β)
 *   E(A+) = (a + β)³ / (6 × β²)
 *   positiveAreaFraction = ((a + β)² / β²) / 2 / ((α + β) / 2)
 *   — positive triangle has base = (a+β), height = (a+β)/β; area = (a+β)²/(2β)
 *
 * Case 4 — Entire distribution below zero: (a + β) ≤ 0
 *   E(A+) = 0, ROV = 0, positiveAreaFraction = 0
 *
 * ROV = positiveAreaFraction × E(A+)
 * possibilisticMean = a + (β − α) / 6  (always, per Collan 2009)
 *
 * @see Collan, M., Fullér, R., Mezei, J. (2009). "A Fuzzy Pay-Off Method for Real Option
 *      Valuation." Journal of Applied Mathematics and Decision Sciences, Article 238196.
 * @see Hassanzadeh, F., Collan, M., Modarres, M. (2012). IEEE Trans. Fuzzy Systems 20(4).
 */
export function calculateFuzzyPayoff(inputs: FuzzyPayoffInputs): FuzzyPayoffResult

All intermediate values must use const, no mutation. The `case` field in the result must
be set to the corresponding enum variant. Results must be finite numbers (guard against
division by zero when α=0 or β=0 — return the limiting value, not NaN/Infinity).

Run `npm run build` — zero TypeScript errors.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 2.3 — Pipeline Gridlock Detector

**Model: haiku**

```
You are implementing the pipeline gridlock detector as a pure function in PrismOS.
Tech stack: TypeScript strict. No side effects.

Create `lib/gridlock.ts`:

Import `PrismProject` from `types/prism-project`.

```typescript
export interface GridlockResult {
  activeCount: number;
  threshold: number;
  isGridlocked: boolean;
  severity: 'ok' | 'warning' | 'critical';
  message: string;
}

/**
 * Detects pipeline gridlock — too many active projects for available resources.
 *
 * severity rules:
 * - activeCount <= threshold → 'ok'
 * - activeCount <= threshold × 1.25 → 'warning'
 * - activeCount > threshold × 1.25 → 'critical'
 *
 * message examples:
 * - ok: "Pipeline healthy: 8 active projects"
 * - warning: "Pipeline at risk: 13 active projects (threshold: 10)"
 * - critical: "Pipeline gridlocked: 18 active projects (threshold: 10). Consider killing or holding projects."
 *
 * Active = status 'active' | 'on-hold' | 'red-flag'.
 * @see Cooper, R.G. (2023). PDMA Handbook Ch. 1 §1.5.2.
 */
export function detectGridlock(projects: PrismProject[], threshold: number): GridlockResult
```

Handle edge cases: threshold ≤ 0 treated as threshold = 1, empty project array returns ok.

Run `npm run build` — zero TypeScript errors.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 2.4 — Time-to-Market Calculator

**Model: haiku**

```
You are implementing the time-to-market (TTM) calculator as pure functions in PrismOS.
Tech stack: TypeScript strict. No side effects.

Create `lib/time-to-market.ts`:

Import `PrismProject` from `types/prism-project`.

```typescript
export interface TtmSummary {
  projectId: string;
  projectName: string;
  /** Days from project creation to actualLaunchDate (or today if targetLaunchDate is set) */
  actualDays: number | null;
  projectedDays: number | null;
  /** Positive = behind schedule, negative = ahead of schedule */
  slippageDays: number | null;
  isLaunched: boolean;
}

export interface PortfolioTtmStats {
  /** Median TTM in days for launched projects */
  medianActualDays: number | null;
  /** Cooper benchmark: top firms ~40% faster than industry average */
  benchmarkFasterPercent: number;   // constant: 40
  /** Projects where targetLaunchDate is set and not yet launched */
  upcomingLaunches: TtmSummary[];
  /** Launched projects with both creation and launch date */
  completedTtm: TtmSummary[];
}

/**
 * Compute TTM summary for a single project.
 * Uses project.createdAt as start date (ISO string field assumed present on PrismProject).
 * @see Cooper, R.G. (2023). PDMA Ch. 1 §1.1.1: top firms are 40% faster to market.
 * @see Kerssens-van Drongelen 1999: speed-to-market is top internal KPI.
 */
export function calculateProjectTtm(project: PrismProject): TtmSummary

/**
 * Roll up TTM stats across the full project portfolio.
 */
export function calculatePortfolioTtm(projects: PrismProject[]): PortfolioTtmStats
```

Date arithmetic: parse ISO strings with `new Date(isoString).getTime()`, compute
difference in days as `Math.round(diff / 86_400_000)`. Never use moment.js or date-fns —
no new dependencies. Guard against invalid date strings (catch parse errors, return null).

Run `npm run build` — zero TypeScript errors.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 2.5 — Budget Variance Calculator

**Model: haiku**

```
You are implementing budget variance calculators as pure functions in PrismOS.
Tech stack: TypeScript strict. No side effects.

Create `lib/budget-variance.ts`:

Import `PrismProject` from `types/prism-project`.
Import `BudgetVarianceSummary`, `PortfolioBudgetHealth` from `types/budget-tracking`.

```typescript
/**
 * Compute budget variance for a single project.
 * varianceAbsolute = actualCostByStage − plannedCostByStage
 * variancePercent = varianceAbsolute / plannedCostByStage × 100
 * status rules:
 *   'no-data' if either field is null/undefined
 *   'on-budget' if |variancePercent| ≤ 5%
 *   'over-budget' if varianceAbsolute > 0 and |variancePercent| > 5%
 *   'under-budget' if varianceAbsolute < 0 and |variancePercent| > 5%
 *
 * Cooper documents budget overruns as a leading kill signal.
 * @see Cooper, R.G. (2023). PDMA Ch. 1; Kerssens-van Drongelen 1999.
 */
export function calculateBudgetVariance(project: PrismProject): BudgetVarianceSummary

/**
 * Roll up budget health across the portfolio.
 * Counts per-project status; sums planned/actual for projects with both fields.
 */
export function calculatePortfolioBudgetHealth(projects: PrismProject[]): PortfolioBudgetHealth
```

Guard: division by zero when `plannedCostByStage === 0` → set percent to null, status to 'no-data'.

Run `npm run build` — zero TypeScript errors.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 2.6 — Newness / Risk Matrix Classifier

**Model: haiku**

```
You are implementing the Newness/Risk Matrix classifier as pure functions in PrismOS.
Tech stack: TypeScript strict. No side effects.

Create `lib/newness-matrix.ts`:

Import `PrismProject`, `TechnologyNewness`, `MarketNewness` from `types/prism-project`.
Import `RiskZone`, `NewnessMatrixCell`, `NEWNESS_MATRIX` from `types/newness-matrix`.

```typescript
/**
 * Classify a project's risk zone from its technology and market newness fields.
 * Returns null if either field is unset.
 * @see Roberts, E.B. & Berry, C.A. (1985). "Entering new businesses." Sloan Management Review.
 * @see Cooper, R.G. (2023). PDMA Handbook Ch. 1, Fig. 1.4.
 */
export function classifyProjectRisk(
  technologyNewness: TechnologyNewness | undefined,
  marketNewness: MarketNewness | undefined,
): NewnessMatrixCell | null

export interface NewnessMatrixPoint {
  projectId: string;
  projectName: string;
  technologyNewness: TechnologyNewness;
  marketNewness: MarketNewness;
  riskZone: RiskZone;
  riskLabel: string;
  resourcesRemaining: number | null; // for bubble size; null if not set on financials
}

/**
 * Map a project array to matrix plot points. Projects without both newness fields are excluded.
 */
export function buildNewnessMatrixPoints(projects: PrismProject[]): NewnessMatrixPoint[]

export interface RiskDistributionSummary {
  low: number;
  medium: number;
  high: number;
  'very-high': number;
  unclassified: number;
}

/**
 * Count projects in each risk zone. Unclassified = missing either newness field.
 */
export function summarizeRiskDistribution(projects: PrismProject[]): RiskDistributionSummary
```

The `resourcesRemaining` field: read from `project.financials?.resourcesRemaining` or
`project.resourcesRemaining` — use whichever path the PrismProject type actually uses.
Check the existing type before coding.

Run `npm run build` — zero TypeScript errors.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

## Layer 3: Tests

> Write tests after Layer 2 functions exist. Prompts 3.1–3.3 can run in parallel.
> Test framework: Vitest (NOT Jest). Use `vitest-axe` (NOT jest-axe) for a11y tests.
> All `src/lib/` functions require 100% coverage — no exceptions.

---

### Prompt 3.1 — Unit Tests for Layer 2 Calculators

**Model: sonnet**

```
You are writing unit tests for PrismOS Layer 2 calculators. Test framework: Vitest
(import from 'vitest', NOT jest). Coverage target: 100% for all lib/ calculator files.
No React Testing Library needed — these are pure function tests.

Create or extend `lib/__tests__/rd-metrics.test.ts`:
- killRate: 0 projects → 0; all killed → 1.0; 3 active 2 killed → 2/5
- hitRate: null when no reviews; 2/3 met with 3 complete reviews → 0.667
- onTimeGateRate: null when no projectedGateDates; test with 2 on-time / 1 late
- rdIntensity: null when revenue=0; 50000/1000000 → 0.05
- calculateRdMetrics: verify rollup returns correct RdMetrics shape

Create `lib/__tests__/fuzzy-payoff.test.ts`:
- Case 1 (all positive): npvPessimistic=1, npvMostLikely=5, npvOptimistic=10
  → positiveAreaFraction=1.0, rov>0, case='all-positive'
- Case 2 (straddle, a>0): npvPessimistic=-2, npvMostLikely=5, npvOptimistic=18
  → 0 < positiveAreaFraction < 1, case='straddle-a-positive'
- Case 3 (straddle, a≤0): npvPessimistic=-8, npvMostLikely=-2, npvOptimistic=10
  → case='straddle-a-negative', rov > 0
- Case 4 (all negative): npvPessimistic=-10, npvMostLikely=-5, npvOptimistic=-1
  → rov=0, positiveAreaFraction=0, case='all-negative'
- Edge case α=0 (pessimistic = most-likely): no NaN, no Infinity
- Edge case β=0 (most-likely = optimistic): no NaN, no Infinity
- possibilisticMean formula: verify a + (β−α)/6 for a simple known case

Create `lib/__tests__/gridlock.test.ts`:
- Empty array + threshold=10 → ok, activeCount=0
- 8 active + threshold=10 → ok
- 11 active + threshold=10 → warning (11 ≤ 12.5)
- 14 active + threshold=10 → critical (14 > 12.5)
- threshold=0 treated as 1: 2 active → critical

Create `lib/__tests__/budget-variance.test.ts`:
- Both null → status='no-data'
- planned=100, actual=104 → status='on-budget' (4% ≤ 5%)
- planned=100, actual=110 → status='over-budget' (10% > 5%)
- planned=100, actual=90 → status='under-budget'
- planned=0, actual=5 → status='no-data' (guard division by zero)
- portfolio rollup: counts correct across mixed statuses

Create `lib/__tests__/newness-matrix.test.ts`:
- classifyProjectRisk: 'new'+'new' → 'very-high'; 'base'+'base' → 'low'
- classifyProjectRisk: undefined technologyNewness → null
- buildNewnessMatrixPoints: excludes projects with missing fields
- summarizeRiskDistribution: counts correct, unclassified incremented for missing fields

Create `lib/__tests__/time-to-market.test.ts`:
- calculateProjectTtm: project with createdAt + actualLaunchDate → correct days
- calculateProjectTtm: missing dates → null fields, isLaunched=false
- calculatePortfolioTtm: medianActualDays=null when no launched projects
- slippageDays positive when behind schedule

Run `npm run test` — all tests must pass with 100% coverage on lib/ files under test.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 3.2 — Realistic Test Fixtures

**Model: haiku**

```
You are creating realistic test fixtures for PrismOS Phase 2 tests. These fixtures use
Cooper case study data patterns so they serve as both tests and documentation.

Create `lib/__tests__/fixtures/phase2-projects.ts`:

Export a set of at least 8 `PrismProject` objects representing a realistic innovation
portfolio. Include variety:
- 2 active projects in early stages (discovery, scoping) — no launch dates yet
- 2 active projects in development/testing — with targetLaunchDate set, no actual
- 1 completed project (status='completed') with actualLaunchDate, hitRateMet=true
- 1 killed project (status='killed') with killedAt timestamp
- 1 project on-hold with both budget fields set showing 8% overrun
- 1 project with technologyNewness='new' and marketNewness='new' (very-high risk)
- At least 2 projects with projectedGateDates set (one on-time, one late)
- At least 2 projects with postLaunchReviewComplete=true

Use realistic names (e.g., "Next-Gen Thermal Interface", "BioGrade Polymer Coating",
"Rapid-Set Adhesive", "Carbon Fiber Composite Panel"). Use realistic financial figures
(ECV $1M–$20M range, resourcesRemaining $100K–$5M range).

Export the array as `PHASE2_FIXTURE_PROJECTS: PrismProject[]`.

Also export individual named fixtures:
- `ACTIVE_EARLY_PROJECT`: one early-stage project
- `COMPLETED_HIT_PROJECT`: the completed project with hitRateMet=true
- `KILLED_PROJECT`: the killed project
- `OVER_BUDGET_PROJECT`: the project with 8% budget overrun
- `VERY_HIGH_RISK_PROJECT`: the new×new technology/market project

These fixtures will be imported by prompt 3.1 tests and 3.3 edge case tests.

Run `npm run build` — zero TypeScript errors (this is a .ts file, not a test file,
so TypeScript checks apply).

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 3.3 — Edge Case Tests

**Model: haiku**

```
You are writing edge case tests for PrismOS Phase 2 calculators. Test framework: Vitest.
Import fixtures from `lib/__tests__/fixtures/phase2-projects.ts`.

Create `lib/__tests__/edge-cases-phase2.test.ts`:

Sections:

1. EMPTY PORTFOLIO
   - calculateRdMetrics([], 0, 0) → all numeric fields 0, nullables null
   - detectGridlock([], 10) → ok, message contains "0 active"
   - calculatePortfolioTtm([]) → medianActualDays null, empty arrays
   - calculatePortfolioBudgetHealth([]) → all counts 0, totals 0
   - buildNewnessMatrixPoints([]) → empty array
   - summarizeRiskDistribution([]) → all zero counts

2. SINGLE PROJECT
   - Single active project with no optional fields set → all nullable returns null
   - Single completed project with all fields set → correct single-item stats
   - Kill rate with only one killed project → 1.0
   - Kill rate with only one active project → 0.0

3. ZERO / BOUNDARY VALUES
   - calculateFuzzyPayoff with npvPessimistic = npvMostLikely = npvOptimistic = 0
     → all-negative case (boundary: a+β = 0), rov = 0, no NaN
   - calculateFuzzyPayoff with very large values (1e9 optimistic) → no overflow
   - calculateFuzzyPayoff with all three equal and positive → all-positive, rov = value
   - calculateBudgetVariance with both fields = 0 → no-data (division by zero guard)
   - calculateRdIntensity(0, 1000000) → 0.0 (not null; zero spend is valid)
   - calculateRdIntensity(50000, 0) → null (zero revenue is undefined)

4. DATA INTEGRITY
   - All functions accept `PHASE2_FIXTURE_PROJECTS` without throwing
   - calculateRdMetrics on fixture set → hitRate non-null (has postLaunchReviewComplete projects)
   - Kill rate on fixture set → between 0 and 1

Run `npm run test` — all tests pass.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

## Layer 4: Store Integration

> Extends Zustand slices. Each prompt touches a different slice file — parallel execution safe.
> Pattern: one file per slice in `store/`, Immer producers for mutations, `shallow` selectors.

---

### Prompt 4.1 — Portfolio Analytics Slice Extensions

**Model: sonnet**

```
You are extending the portfolio analytics Zustand slice in PrismOS with Phase 2 KPIs.
Tech stack: Zustand 5 + Immer, TypeScript strict.

File to modify: `store/portfolio-slice.ts` (or the slice that manages portfolio-level
computed state — check the existing file).

Read the existing slice before editing. Preserve all existing actions and selectors.

Add to the slice state:
```typescript
rdMetrics: RdMetrics | null;        // null until computed
portfolioRevenue: number;            // user-configured in settings; default 0
gridlockThreshold: number;           // user-configured; default 10
```

Add actions:
- `setPortfolioRevenue(revenue: number): void` — updates `portfolioRevenue`, persists to
  settings repo (check how existing settings fields are persisted)
- `setGridlockThreshold(threshold: number): void` — updates `gridlockThreshold`
- `recomputeRdMetrics(): void` — calls `calculateRdMetrics` from `lib/rd-metrics.ts` using
  current projects + portfolioRevenue + sum of actualCostByStage totals from active projects;
  stores result in `rdMetrics`. This is triggered after any project mutation.

Add selectors:
```typescript
export function useRdMetrics() { return usePortfolioStore(s => s.rdMetrics, shallow); }
export function useGridlockResult() {
  // Calls detectGridlock(projects, threshold) via useMemo in the selector — but per
  // CLAUDE.md convention, derived calculations go in components/hooks, not selectors.
  // Instead: export raw values, let the component call detectGridlock.
  return usePortfolioStore(s => ({
    threshold: s.gridlockThreshold,
    portfolioRevenue: s.portfolioRevenue,
  }), shallow);
}
```

Import `calculateRdMetrics` from `lib/rd-metrics.ts`.
Import `RdMetrics` from `types/rd-metrics`.

Ensure `recomputeRdMetrics` is called inside the existing `addPrismProject`,
`updatePrismProject`, and `deletePrismProject` actions (or wherever project mutations occur).

Run `npm run build` + `npm run test` — all pass.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 4.2 — Gate Review Slice

**Model: sonnet**

```
You are creating a new Zustand slice for gate review records in PrismOS.
Tech stack: Zustand 5 + Immer, TypeScript strict. Follow the slice pattern in CLAUDE.md:
one file per slice, Immer producers, shallow selectors. Persist via Zustand slice + localStorage helpers in store/prism-storage.ts.

Create `store/gate-review-slice.ts`:

Import `GateReviewRecord` from `types/gate-review`.
Follow the pattern of `store/gate-decision-slice.ts` (read it first for conventions).

State:
```typescript
interface GateReviewSliceState {
  reviews: GateReviewRecord[];
  isLoading: boolean;
}
```

Actions (all mutations via Immer `produce`):
- `loadGateReviews(): Promise<void>` — loads from repo, validates with
  `GateReviewRecordSchema.safeParse`, filters invalid records with a console.warn
- `addGateReview(record: Omit<GateReviewRecord, 'id' | 'createdAt' | 'updatedAt'>): void`
  — generates `id` via `crypto.randomUUID()`, stamps `createdAt`/`updatedAt` as ISO strings,
  persists to repo
- `updateGateReview(id: string, patch: Partial<GateReviewRecord>): void` — stamps `updatedAt`
- `deleteGateReview(id: string): void`

Selectors:
- `useGateReviewsByProject(projectId: string)` — returns reviews for a single project,
  sorted by `reviewDate` descending
- `useGateReviewsByGate(projectId: string, gateNumber: number)` — filter further by gate

Persistence: persist via Zustand slice + localStorage helpers in `store/prism-storage.ts`. Do not route through the repo abstraction — PrismOS slices bypass the repo layer and persist directly to localStorage.

Run `npm run build` + `npm run test` — all pass.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 4.3 — Budget Tracking Slice Extension

**Model: haiku**

```
You are extending the PrismOS project slice to expose budget variance data. Tech stack:
Zustand 5 + Immer, TypeScript strict.

File to modify: `store/prism-project-slice.ts` (or the slice managing PrismProject CRUD).
Read the existing file before editing. Preserve all existing actions and selectors.

Add selector:
```typescript
import { calculateBudgetVariance, calculatePortfolioBudgetHealth } from '../lib/budget-variance';
import type { BudgetVarianceSummary, PortfolioBudgetHealth } from '../types/budget-tracking';
import { shallow } from 'zustand/shallow';

/**
 * Per-project budget variance. Computed on-demand (not stored in state).
 * Pure calculation — no store mutation.
 */
export function useProjectBudgetVariance(projectId: string): BudgetVarianceSummary | null {
  const project = usePrismProjectStore(s => s.projects.find(p => p.id === projectId));
  if (!project) return null;
  return calculateBudgetVariance(project);
}

/**
 * Portfolio-level budget health. Computed on-demand from current project array.
 */
export function usePortfolioBudgetHealth(): PortfolioBudgetHealth {
  const projects = usePrismProjectStore(s => s.projects, shallow);
  return calculatePortfolioBudgetHealth(projects);
}
```

These selectors compute on every render but are lightweight (no I/O). If the existing slice
already uses React.useMemo patterns for derived data, follow that pattern instead.

Ensure the `updatePrismProject` action (or equivalent) accepts and persists
`plannedCostByStage`, `actualCostByStage`, and `budgetVarianceNote` fields — they must flow
through to localStorage via the prism-storage helpers.

Run `npm run build` + `npm run test` — all pass.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

## Layer 5: UI / Presentation

> Each prompt is a self-contained UI component. Read dependencies listed in each prompt
> before coding. Accessibility rules: color + icon always; vitest-axe in tests; WCAG AA.
> Chart palette: gray-first (Schwabish principle), amber `#F59E0B` as primary accent.

---

### Prompt 5.1 — Dashboard KPI Cards (Phase 2)

**Model: sonnet**

```
You are adding Phase 2 KPI cards to the PrismOS portfolio dashboard. Tech stack:
Next.js 15, TypeScript strict, shadcn/ui + Tailwind 3, Lucide React icons, Zustand.

Read before coding:
- `components/dashboard/` — existing KPI card components and patterns
- `store/portfolio-slice.ts` — `useRdMetrics`, `useGridlockResult`
- `lib/gridlock.ts` — `detectGridlock`, `GridlockResult`
- `types/rd-metrics.ts` — `RdMetrics`

Files to create/modify:
- Create `components/dashboard/Phase2KpiCards.tsx`
- Modify the main dashboard page/component to render `<Phase2KpiCards />`

`Phase2KpiCards` renders 4 new KPI cards in a responsive grid (match existing card layout):

1. GRIDLOCK CARD
   - Uses `useRdMetrics` + `useGridlockResult` from portfolio slice
   - Calls `detectGridlock(projects, threshold)` in `useMemo`
   - Icon: `AlertTriangle` (warning/critical) or `CheckCircle` (ok) — NEVER color-only
   - Color: green (ok) / amber (warning) / red (critical)
   - Label: "Pipeline Health" — value: activeCount + "/" + threshold + " projects"
   - Badge: severity string with icon

2. KILL RATE CARD
   - Source: `rdMetrics.killRate` (formatted as %)
   - Icon: `XCircle`
   - Tooltip: "Cooper benchmark: healthy portfolios kill 30–50% of projects"
   - Color: amber if killRate < 0.15 (too few kills — zombie projects) or
     > 0.60 (too many kills); green if 0.15–0.60

3. HIT RATE CARD
   - Source: `rdMetrics.hitRate` — show "—" if null (insufficient data)
   - Icon: `Target`
   - Label: "Hit Rate" — subtitle: "Projects meeting financial objectives"
   - Cooper benchmark: ~44% (display as tooltip reference)

4. ON-TIME GATE RATE CARD
   - Source: `rdMetrics.onTimeGateRate` — show "—" if null
   - Icon: `Clock`
   - Cooper benchmark: ~44% on time (tooltip)
   - Color: green if > 0.60, amber if 0.40–0.60, red if < 0.40

All cards must pass vitest-axe WCAG AA: add `aria-label` to badges, `role="status"` on
live-updating values, meaningful icon `aria-hidden="true"`.

Add a Vitest + React Testing Library test file `components/dashboard/__tests__/Phase2KpiCards.test.tsx`:
- Renders without error with null rdMetrics (loading state)
- Renders kill rate as percentage
- Kill rate card shows correct icon color for zombie portfolio (<15%)
- vitest-axe: `expect(await axe(container)).toHaveNoViolations()`

Run `npm run build` + `npm run test` — all pass.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 5.2 — Portfolio on a Page Table View

**Model: sonnet**

```
You are adding a "Portfolio on a Page" table view to the PrismOS Pipeline page.
Tech stack: Next.js 15, TypeScript strict, shadcn/ui + Tailwind 3, Lucide React, nuqs.

Read before coding:
- `components/pipeline/` — existing pipeline views (Grid, Kanban) and the view-mode toggle
- `types/prism-project.ts` — `StageGateStage` enum values and their order
- Existing URL state pattern with nuqs (look for `useQueryState` usage)

Files to create/modify:
- Create `components/pipeline/PortfolioOnAPageView.tsx`
- Modify the pipeline page view-mode toggle to include a "Page" option

The Portfolio on a Page is a matrix table:
- Rows: one per project (sorted by innovationType, then stage)
- Columns: project name + one column per stage-gate stage in order:
  discovery | scoping | business-case | development | testing | launch | post-launch
- Cell content: if the project is currently IN that stage → the project's `stageChangedAt`
  date (formatted as "MMM YYYY"); if the project has PASSED that stage → a filled dot
  `●` (use `CheckCircle` icon, small); if not yet reached → empty
- Current stage cell: `bg-[#1e3a5f]/10 font-medium` highlight
- Killed projects: show in a separate "Discontinued" section below a divider with
  `opacity-60`, icon `XCircle` on the project name

Format dates as short month + year (no external library — use `new Date(s).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })`).

Empty state: if no projects, show a centered message with a `LayoutGrid` icon: "No projects
in the pipeline. Add a project to get started."

A11y: table must have `<caption>` element ("Portfolio on a Page — project stage history"),
`scope="col"` on headers, `scope="row"` on project name cells.

Add a test `components/pipeline/__tests__/PortfolioOnAPage.test.tsx`:
- Renders table with correct column headers
- Current stage cell has highlight class
- Killed projects render in discontinued section
- vitest-axe: no violations

Run `npm run build` + `npm run test` — all pass.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 5.3 — Fuzzy Pay-Off Calculator on Methodology Hub

**Model: sonnet**

```
You are adding an interactive Fuzzy Pay-Off Method calculator to the PrismOS Methodology Hub.
Tech stack: Next.js 15, TypeScript strict, shadcn/ui + Tailwind 3, React Hook Form +
@hookform/resolvers, Recharts 3, Lucide React, Zod 3.x.

Read before coding:
- `components/methodology/` — existing methodology hub components and layout pattern
- `lib/fuzzy-payoff.ts` — `calculateFuzzyPayoff`
- `types/fuzzy-payoff.ts` — `FuzzyPayoffInputsSchema`, `FuzzyPayoffResult`

Create `components/methodology/FuzzyPayoffCalculator.tsx`:

Form (React Hook Form + Zod resolver using `FuzzyPayoffInputsSchema`):
- Three numeric inputs: "Pessimistic NPV ($)", "Most-Likely NPV ($)", "Optimistic NPV ($)"
- Currency formatting: display as-is (no library), placeholder e.g. "-2000000"
- Validation errors shown inline with `role="alert"` on error containers
- Calculate button: `bg-[#1e3a5f] text-white` — shows loading state for 300ms (visual feedback)

Result display (shown after first successful calculation):
- ROV (Real Option Value): large number, formatted with `Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact' })`
- Success Factor: formatted as %, with label "Possibilistic likelihood of profitable outcome"
  and a tooltip: "This is a possibilistic measure, not a classical probability. Do not equate
  with Ps."
- Possibilistic Mean: compact currency format
- Alpha (downside spread) and Beta (upside spread): compact currency

Triangle visualization (Recharts AreaChart):
- X-axis: NPV range from npvPessimistic to npvOptimistic
- Area chart: triangular shape peaking at npvMostLikely (height = 1.0, normalized)
- Fill: positive area (above zero) → `fill="#1e3a5f" opacity=0.4`,
  negative area → `fill="#e11d48" opacity=0.3`
- Zero line: vertical `ReferenceLine` at x=0 with label "Break-even"
- Generate 50 data points from pessimistic to optimistic; at each x, compute the triangle
  height using linear interpolation (left slope: 0→1 from pessimistic to mostLikely;
  right slope: 1→0 from mostLikely to optimistic); split into positive/negative series

Interpretation text block below chart:
- "A high ROV with a low Success Factor indicates a high-upside, high-risk project."
- "Compare ROV to your ECV to check for method agreement."
- Citation: Collan et al. (2009), Hassanzadeh et al. (2012).

Add the calculator to the appropriate Methodology Hub page (check existing routing).

Add test `components/methodology/__tests__/FuzzyPayoffCalculator.test.tsx`:
- Renders form with three inputs
- Submitting valid inputs renders ROV and success factor
- Invalid input (pessimistic > most-likely) shows validation error with role="alert"
- vitest-axe: no violations

Run `npm run build` + `npm run test` — all pass.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 5.4 — Newness / Risk Matrix Bubble Chart

**Model: sonnet**

```
You are adding a Newness/Risk Matrix bubble chart to the PrismOS portfolio section.
Tech stack: Next.js 15, TypeScript strict, shadcn/ui + Tailwind 3, Recharts 3 or plain SVG
(visx is deferred to Phase 3 — do NOT use @visx packages), Lucide React.

Read before coding:
- `components/portfolio/` — existing bubble chart for guidance on Recharts ScatterChart pattern
- `lib/newness-matrix.ts` — `buildNewnessMatrixPoints`, `NewnessMatrixPoint`
- `types/newness-matrix.ts` — `NEWNESS_MATRIX`, `RISK_ZONE_COLORS`, `RiskZone`
- `types/prism-project.ts` — `TechnologyNewness`, `MarketNewness` enums

Create `components/portfolio/NewnessRiskMatrix.tsx`:

Layout: a 3×3 grid with colored background cells + project bubbles overlaid.

Grid structure:
- X-axis: Market Newness (base → familiar → new, left to right)
- Y-axis: Technology Newness (base → familiar → new, bottom to top)
- 9 cells: color-coded by `RISK_ZONE_COLORS[riskZone]` at 20% opacity as background
- Cell labels: risk zone label in center of each cell (e.g. "Low Risk"), small muted text

Project bubbles (use plain SVG circles or Recharts ScatterChart):
- Positioned at the center of their cell (jitter slightly if multiple projects in same cell
  using a deterministic offset by project index to avoid overlap)
- Bubble size: proportional to `resourcesRemaining` (min radius 8, max 28); use 16 if null
- Color: filled with `RISK_ZONE_COLORS[riskZone]` at 80% opacity, stroke white
- Label: project name on hover (tooltip using shadcn Tooltip)
- Gray-first: default all bubbles gray (`fill="#6b7280"`); hover → full risk zone color

Axis labels:
- X-axis bottom: "Market Newness →" with sub-labels "Base / Adjacent / New to Firm"
- Y-axis left: "Technology Newness →" rotated, same sub-labels

Empty state: if fewer than 2 projects have both newness fields set, show a callout:
`<InfoIcon>` + "Set Technology Newness and Market Newness on projects to populate this view."
with a link to the project edit form.

A11y: wrap SVG in `role="img"` with `aria-label="Newness/Risk Matrix: portfolio risk
distribution"`. Each bubble: `aria-label="{projectName}: {riskLabel}"`. Color + shape used
(not color alone — risk zone also indicated by cell label text). Add `tabIndex={0}` on
bubbles for keyboard navigation.

Citation note at bottom: "Roberts & Berry (1985); Cooper PDMA (2023) Ch. 1, Fig. 1.4."

Wire into the Portfolio page alongside the ECV bubble chart (new tab or section — match
the existing Portfolio page tab/section pattern).

Add test `components/portfolio/__tests__/NewnessRiskMatrix.test.tsx`:
- Renders empty state when no projects have newness fields
- Renders grid with project count matching fixture data
- vitest-axe: no violations

Run `npm run build` + `npm run test` — all pass.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 5.5 — Budget Variance Cards on Project Detail

**Model: sonnet**

```
You are adding budget variance display to the PrismOS project detail view.
Tech stack: Next.js 15, TypeScript strict, shadcn/ui + Tailwind 3, Lucide React,
React Hook Form (for edit mode).

Read before coding:
- `components/pipeline/ProjectDetailView.tsx` — existing layout and edit mode pattern
- `store/prism-project-slice.ts` — `useProjectBudgetVariance` selector
- `types/budget-tracking.ts` — `BudgetVarianceSummary`
- The edit mode pattern from `docs/plans/project-edit-plan.md`

Files to create/modify:
- Create `components/pipeline/BudgetVarianceCard.tsx`
- Modify `components/pipeline/ProjectDetailView.tsx` to render `<BudgetVarianceCard>`

`BudgetVarianceCard` props: `{ projectId: string; isEditing: boolean; onUpdate: (patch) => void }`

Read mode display (shadcn Card):
- Title: "Budget Status" with icon `DollarSign`
- Status badge: color + icon (NEVER color alone)
  - on-budget → `CheckCircle` icon, green badge "On Budget"
  - over-budget → `TrendingUp` icon, red badge "Over Budget (+X%)"
  - under-budget → `TrendingDown` icon, blue badge "Under Budget (−X%)"
  - no-data → `MinusCircle` icon, gray badge "No Data"
- Two rows: "Planned to Date" and "Actual to Date" (formatted currency, null → "—")
- Variance row: show `varianceAbsolute` + `variancePercent` (positive red, negative blue)
- If `budgetVarianceNote` is set, show it in a `<blockquote>` with a `FileText` icon

Edit mode (within existing amber-tinted edit area):
- Numeric inputs for `plannedCostByStage` and `actualCostByStage` (current stage totals)
- Textarea for `budgetVarianceNote` (optional)
- All inputs use React Hook Form register (passed down or local form context)
- Inline validation: both cost fields must be ≥ 0

Placement: insert the card in the project detail drawer/page in the financials section,
below existing ECV/PI display.

A11y: status badge uses `role="status"`, icon has `aria-hidden="true"`, variance percent
value has `aria-label="Budget variance: X percent over/under"`.

Add test `components/pipeline/__tests__/BudgetVarianceCard.test.tsx`:
- Renders "No Data" badge when both fields null
- Renders "Over Budget" badge with TrendingUp icon when 10% over
- Renders "On Budget" when within 5%
- Edit mode renders two inputs
- vitest-axe: no violations

Run `npm run build` + `npm run test` — all pass.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 5.6 — Time-to-Market Timeline Visualization

**Model: sonnet**

```
You are adding a time-to-market timeline to the PrismOS dashboard and project detail.
Tech stack: Next.js 15, TypeScript strict, shadcn/ui + Tailwind 3, Recharts 3, Lucide React.

Read before coding:
- `lib/time-to-market.ts` — `calculatePortfolioTtm`, `TtmSummary`, `PortfolioTtmStats`
- `components/dashboard/` — existing dashboard card patterns
- `components/pipeline/ProjectDetailView.tsx` — existing detail layout

Create `components/dashboard/TtmDashboardCard.tsx`:
- Uses `calculatePortfolioTtm` (called in `useMemo` from current project array)
- Displays `medianActualDays` as primary metric (formatted as "X days" or "—")
- Subtitle: "Median time to market — top firms 40% faster than average (Cooper 2023)"
- Secondary: count of upcoming launches (projects with targetLaunchDate set, not yet launched)
- If medianActualDays null: "No completed launches yet"
- Icon: `Rocket`

Create `components/pipeline/TtmTimelineBar.tsx`:
- Props: `{ summary: TtmSummary }`
- A horizontal progress bar showing current elapsed days vs. projectedDays
- If behind schedule (`slippageDays > 0`): bar extends past the projected end, red overflow
- If ahead: green completion indicator
- If no dates set: gray placeholder bar + "No launch date set"
- For launched projects: show actual vs. projected as two stacked labels
- Compact enough to fit in the project detail summary section

Add `<TtmTimelineBar>` to `ProjectDetailView.tsx` in the summary/overview section.
Add `<TtmDashboardCard>` to the portfolio dashboard.

A11y: progress bar uses `role="progressbar"` with `aria-valuenow`, `aria-valuemin=0`,
`aria-valuemax` set to projectedDays. Status (ahead/behind) indicated by color + text.

Add tests:
- `TtmDashboardCard`: renders "—" when no completed launches; renders day count otherwise
- `TtmTimelineBar`: renders placeholder when no dates; shows slippage label when behind
- vitest-axe: no violations on either component

Run `npm run build` + `npm run test` — all pass.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 5.7 — Gate Review Form + History View

**Model: sonnet**

```
You are building the gate review form and history view for PrismOS. This is the formal
gate review workflow: minutes, deliverable checklist, attendees, Go/Kill decision.
Tech stack: Next.js 15, TypeScript strict, shadcn/ui + Tailwind 3, React Hook Form +
@hookform/resolvers, Lucide React, Zod 3.x, Sonner toasts.

Read before coding:
- `types/gate-review.ts` — `GateReviewRecordSchema`, `DEFAULT_GATE_DELIVERABLES`, types
- `store/gate-review-slice.ts` — `addGateReview`, `useGateReviewsByProject`
- `components/pipeline/ProjectDetailView.tsx` — existing tab/section structure
- `docs/plans/ai-prism-plan.md` — design principles (React Hook Form, progressive disclosure)

Create `components/gates/GateReviewForm.tsx`:
Props: `{ projectId: string; gateNumber: number; onSuccess?: () => void }`

Form sections (React Hook Form, Zod resolver on `GateReviewRecordSchema`):
1. Header: "Gate [N] Review — [date picker, default today]"
2. Decision (required): segmented pill group for 'go' | 'kill' | 'hold' | 'recycle'
   - Use `role="radiogroup"` + roving tabindex (per CLAUDE.md a11y requirement)
   - 'kill' pill → destructive red when selected; others: gray → primary accent when selected
3. Rationale (required): `<Textarea>` min 20 chars — explicit Go/Kill rationale
4. Deliverables checklist: pre-populated from `DEFAULT_GATE_DELIVERABLES[gateNumber]`
   - Each row: checkbox + label + "required" badge if required
   - "Add custom deliverable" button appends a new row with text input
5. Attendees: table with Name + Role + "Signed Off" checkbox rows
   - "Add Attendee" appends a row
6. Minutes (optional): `<Textarea>` for free-form notes

Submit: calls `addGateReview`, shows Sonner toast on success, calls `onSuccess()`.
Cancel: `form.reset()`, calls `onSuccess()`.

Loading/error: submission shows spinner → success checkmark or inline error (role="alert").

Create `components/gates/GateReviewHistory.tsx`:
Props: `{ projectId: string }`
- Uses `useGateReviewsByProject`
- Renders a timeline list (newest first) of review cards
- Each card: date, gate number, decision badge (icon + color), rationale excerpt, attendee count
- Decision icons: `CheckCircle` (go/green), `XCircle` (kill/red), `PauseCircle` (hold/amber),
  `RotateCcw` (recycle/blue) — never color-only
- Click to expand: shows full minutes + deliverable checklist (read-only)
- Empty state: "No gate reviews recorded yet" with `ClipboardList` icon

Wire both into the project detail page as a new "Gate Reviews" tab or expandable section
(match existing tab pattern).

Add tests:
- `GateReviewForm`: renders 4 decision options; required rationale shows error; submit calls store
- `GateReviewHistory`: renders empty state; renders review card with correct decision icon
- vitest-axe: no violations on either component

Run `npm run build` + `npm run test` — all pass.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

### Prompt 5.8 — R&D Intensity Metric on Settings / About

**Model: haiku**

```
You are adding the R&D Intensity metric configuration and display to the PrismOS
Settings page. Tech stack: Next.js 15, TypeScript strict, shadcn/ui + Tailwind 3,
React Hook Form, Zod 3.x, Lucide React, Sonner toasts.

Read before coding:
- `components/settings/` — existing settings tabs and form patterns
- `store/portfolio-slice.ts` — `setPortfolioRevenue`, `setGridlockThreshold`, `useRdMetrics`
- `lib/rd-metrics.ts` — `calculateRdIntensity`

Files to modify:
- `components/settings/` — add a new "Portfolio Benchmarks" section or extend the existing
  settings tab that handles portfolio configuration

Add a "Portfolio Benchmarks" settings section with these two inputs:

1. ANNUAL PORTFOLIO REVENUE
   - Input: numeric, label "Annual Portfolio Revenue ($)"
   - Helper: "Used to compute R&D Intensity. Enter total revenue associated with this
     innovation portfolio."
   - On save: calls `setPortfolioRevenue(value)`, triggers `recomputeRdMetrics()`
   - Validation: ≥ 0

2. PIPELINE CAPACITY THRESHOLD
   - Input: numeric integer, label "Pipeline Capacity (max active projects)"
   - Helper: "Projects beyond this threshold trigger the gridlock warning. Cooper recommends
     sizing to available FTE capacity."
   - On save: calls `setGridlockThreshold(value)`
   - Validation: integer ≥ 1

Display (read-only, below inputs):

R&D INTENSITY CARD (shadcn Card, compact):
- Computes `calculateRdIntensity(totalRdSpend, portfolioRevenue)` from `useRdMetrics`
- Shows formatted percentage, e.g. "3.2%"
- Industry benchmark note: "Specialty chemicals/materials benchmark: 2–5%
  (Fu et al. 2024, ISO 56000)"
- Status badge: color + icon
  - Below 2% → `TrendingDown` amber "Below Industry Benchmark"
  - 2–5% → `CheckCircle` green "Within Benchmark Range"
  - Above 5% → `TrendingUp` blue "Above Industry Benchmark (R&D-intensive)"
  - null (no revenue configured) → `InfoIcon` gray "Configure revenue to compute"
- Citation: "Source: Fu et al. (2024) IJARBSS; ISO 56000:2020"

A11y: status badge uses color + icon + text. Input labels have explicit `htmlFor`.
Error messages use `role="alert"`.

Add test `components/settings/__tests__/PortfolioBenchmarks.test.tsx`:
- Both inputs render
- R&D Intensity shows "Configure revenue" state when portfolioRevenue=0
- Shows percentage when revenue > 0
- vitest-axe: no violations

Run `npm run build` + `npm run test` — all pass.

Update `docs/plans/work_journal_v2.md` with a summary of what was built, any architectural
decisions made, and the current status.
```

---

## Execution Map

```
Layer 1 (parallel):  [1.1 R&D types] [1.2 Fuzzy types] [1.3 Gate review types]
                     [1.4 Budget types] [1.5 Newness types]
                          |
Layer 2 (parallel):  [2.1 R&D calculators] [2.2 Fuzzy calc] [2.3 Gridlock]
                     [2.4 TTM calc] [2.5 Budget variance] [2.6 Newness classifier]
                          |
Layer 3 (parallel):  [3.1 Unit tests] [3.2 Fixtures] [3.3 Edge cases]
                     (3.1 depends on 3.2 fixtures — run 3.2 first or together)
                          |
Layer 4 (parallel):  [4.1 Portfolio slice] [4.2 Gate review slice] [4.3 Budget selector]
                          |
Layer 5 (parallel):  [5.1 KPI cards] [5.2 Portfolio on a Page] [5.3 Fuzzy calculator]
                     [5.4 Newness matrix] [5.5 Budget cards] [5.6 TTM timeline]
                     [5.7 Gate review form] [5.8 R&D Intensity settings]
                          |
                   === BUILD + TEST GATE ===
                   npm run build && npm run test
```

## Budget

| Layer | Prompts | Model | Est. LOC |
|-|-|-|-|
| 1 Types | 1.1–1.5 | haiku | ~150 |
| 2 Logic | 2.1–2.6 | haiku/sonnet | ~350 |
| 3 Tests | 3.1–3.3 | haiku/sonnet | ~400 |
| 4 Store | 4.1–4.3 | haiku/sonnet | ~200 |
| 5 UI | 5.1–5.8 | sonnet | ~1,200 |
| **Total** | **20 prompts** | | **~2,300 LOC** |

## Notes

- `work_journal_v2.md` must be updated at the end of every prompt — track decisions there.
- If a Phase 1 quick win (kill rate card, gridlock badge) was already shipped, the Layer 5
  prompts for those cards should skip the creation step and only extend/style the existing component.
- Layer 2 functions that read `project.financials?.resourcesRemaining`: check the actual
  `PrismProject` type before assuming the field path — the financials sub-object path may differ.
- Gate review slice (4.2) is the most complex store addition; persist via Zustand slice + localStorage helpers in store/prism-storage.ts (not the repo abstraction layer).
