> **Historical spec (Phase 2).** Written against the Clerk + Turso + `src/`
> directory structure. Auth is now Better Auth; persistence is Drizzle/libsql;
> code lives at repo root (no `src/` prefix). See spec-v3.md for Phase 3 spec.

# PrismOS Phase 2 — Developer Specification v2.0

> Compiled 2026-03-26. Covers Phase 1 remaining quick wins + full Phase 2 portfolio analytics.
> Authoritative — supersedes any conflicting plan documents for Phase 2 scope.

> **Data Model (2026-03-26):** Field names match code as of 2026-03-26. Fields marked *(Phase 2)* are planned additions not yet in the type system — they will be added by Layer 1 prompts before any UI work begins. The code is the source of truth — update this spec if types change.

---

## 1. Project Overview

### 1.1 What PrismOS Is

PrismOS is a free, open-source innovation portfolio management platform built on Bob Cooper's published NPD frameworks. It implements PRISM scoring, ECV (Expected Commercial Value), stage-gate process management, and portfolio analytics as interconnected tools. Target audience: R&D directors, portfolio boards, and PLMTs at companies running formal NPD processes.

The immediate goal is a polished demo for Bob Cooper and LinkedIn. The long-term goal is the definitive open-source alternative to Planview, Accolade, and ITONICS for Cooper-framework users.

**Framework basis**: Cooper's PRISM (7 criteria, 20 sub-factors), ECV (gate-specific, 5 formulas), Stage-Gate (Full/Lite/XPress/TD variants), and related portfolio frameworks. All formulas cite their source paper. All Ps outputs carry the Cooper (2025) calibration disclaimer.

### 1.2 Current State — v0.1.x (Already Shipped)

| Feature | Status |
|-|-|
| PRISM scoring engine | Shipped — 7 criteria, 20 sub-factors, discrete button groups |
| Ps lookup table | Shipped — 16-point calibration, disclaimer required |
| Gate-specific ECV | Shipped — 5 formulas dispatched by `gateNumber` |
| Productivity Index | Shipped — ECV / resourcesRemaining |
| NPVI | Shipped — % revenue from products in configurable window |
| Portfolio bubble chart | Shipped — Recharts ScatterChart, gray-first, amber accent |
| Strategic Buckets | Shipped — target vs. actual by innovation type |
| Pipeline grid view | Shipped — sortable/filterable table |
| Project detail drawer | Shipped — summary, PRISM, financials, ECV, AI prompts |
| Ideas pipeline | Shipped — separate Kanban |
| Gate health dashboard | Shipped — criteria status across active projects |
| Methodology Hub | Shipped — 8 Cooper frameworks + 4 complementary |
| AI-PRISM prompt generation | Shipped — LLM-ready prompts for copy-paste |
| Guided tour | Shipped — driver.js, opt-in |
| Settings | Shipped — portfolio config, data management, display |
| Demo data | Shipped — Cooper case study projects |
| PWA + SEO | Shipped — offline-capable, Open Graph, Vercel Analytics |

### 1.3 Phase 2 Scope

Phase 2 adds two groups of work:

**Group A — Phase 1 Quick Win Completions** (items not yet shipped): Pipeline gridlock alert, kill/hit rate metrics, Portfolio-on-a-Page, Fuzzy Pay-Off calculator, stage-gated canvas fields, on-time gate rate.

**Group B — Phase 2 Portfolio Analytics**: Time-to-market tracker, Newness/Risk Matrix, budget variance tracking, R&D Intensity metric, gate review formal workflow, NPPM KPI dashboard panel, product roadmap timeline, Project Charter template, RDP/NPM conversion metrics.

**Also tracked in this spec** (planned work from session): AI-PRISM workflow (Project Canvas → AI Prompt → AI Rater → Group Review → Debate Zones), Project editability (edit mode, status actions, team editor), and UI overhaul (financial scaling, chart polish, typography, navy sidebar).

---

## 2. Architecture

### 2.1 Tech Stack

| Layer | Technology | Notes |
|-|-|-|
| Framework | Next.js 15 (App Router) | SSR + file-based routing |
| Language | TypeScript 5.8+ strict | `"strict": true` — no exceptions |
| State | Zustand 5 + Immer | Slice pattern, shallow selectors |
| UI | shadcn/ui (Radix base) + Tailwind 3.x | Tailwind v3 — v4 migration deferred |
| Charts | Recharts 3 (all charts) | ScatterChart for bubble chart; visx deferred to Phase 3 |
| URL State | nuqs | Filter state — bookmark/share |
| Tour | driver.js | NOT shepherd.js (AGPL conflict) |
| Validation | Zod 3.x | NOT v4 — breaking API changes |
| Forms | React Hook Form + @hookform/resolvers | All forms |
| Icons | Lucide React | Only icon library |
| Notifications | Sonner | Toast notifications |
| Testing | Vitest + React Testing Library + vitest-axe | vitest-axe for WCAG AA |
| Persistence (default) | localStorage | Zero-infrastructure, offline |
| Persistence (opt-in) | Turso via `@libsql/client` | Edge SQLite |
| Auth (opt-in) | Clerk | Org support, free 10K MAU |
| Deployment | Vercel | Free tier, zero-config |

### 2.2 File Organization

```
src/
  types/        TypeScript interfaces + Zod schemas (co-located)
  lib/          Pure calculation functions (no side effects, no store imports)
  store/        Zustand slices (one file per slice)
  repo/         Repository abstraction
    index.ts      createRepo() — checks NEXT_PUBLIC_USE_TURSO
    local-storage.ts
    turso.ts
    types.ts      IRepo interface
  components/
    ui/           shadcn/ui primitives (generated)
    shared/       AppShell, Header, Sidebar
    dashboard/    Portfolio dashboard widgets
    pipeline/     Kanban, Grid, project cards, ProjectDetailView
    prism/        PRISM evaluation, ProjectCanvas, AI rater modals
    portfolio/    Bubble chart, strategic buckets, rankings
    gates/        Gate health dashboard
    ideas/        Ideas pipeline
    methodology/  Interactive methodology hub
    settings/     Settings tabs
  data/           Demo data, constants (PRISM_CRITERIA, DEFAULT_PS_MODEL)
  hooks/          Custom React hooks
  app/            Next.js App Router pages (thin wrappers)
docs/
  research/       Reference reports — READ ONLY
  reviews/        Review artifacts — gitignored
  plans/          spec.md, spec-v2.md (this file), work_journal.md, plan files
```

### 2.3 State Management

**Slice pattern**: One file per slice in `src/store/`. All mutations via Immer producers. Selectors use `shallow` from `zustand/shallow`.

```typescript
// Required selector pattern
const projects = useProjectStore(s => s.projects, shallow);
// Never: const projects = useProjectStore(s => [...s.projects]);
```

**Computed values**: Pure calculations live in `src/lib/` and are called via `useMemo` in components. Never store derived values in Zustand (e.g., `calculateGroupStats` is called in `GroupScoringPanel` via `useMemo`, not stored in slice).

### 2.4 Data Persistence

Default: localStorage. All reads/writes go through the repo abstraction — never touch localStorage directly in components or slices.

`createRepo()` checks `NEXT_PUBLIC_USE_TURSO`. If true, routes to Turso client. The component/slice layer sees only the `IRepo` interface.

**Boundary rule**: `safeParse` on every localStorage load and Turso read. Lazy evaluation (`z.lazy()`) for any recursive types.

### 2.5 Repository Abstraction Pattern

```
Component → Zustand slice → createRepo() → (localStorage | Turso)
```

No SQL strings in components or slices. No localStorage calls outside `src/repo/local-storage.ts`.

---

## 3. Data Model

### 3.1 PrismProject

All fields with Zod schema co-located in `src/types/prism-project.ts`.

```typescript
export interface PrismProject {
  // Core identity
  id: string;
  name: string;
  description?: string;
  createdAt: string;       // ISO 8601
  updatedAt: string;

  // Stage-Gate state
  stage: StageGateStage;   // 'discovery' | 'scoping' | 'business-case' | 'development' | 'testing' | 'launch' | 'post-launch'
  gateNumber: number;      // 1-5 — CONTROLS ECV FORMULA — never omit
  processVariant: 'full' | 'lite' | 'xpress' | 'td';
  trackType: 'commercial' | 'technology-development';

  // Classification
  innovationType: string;  // matches StrategicBucket keys
  trl: number;             // 1-9 integer — never string
  strategicArena?: string;
  technologyNewness?: 'base' | 'familiar' | 'new';   // NEW Phase 2
  marketNewness?: 'base' | 'familiar' | 'new';       // NEW Phase 2

  // Status & lifecycle
  status: 'active' | 'on-hold' | 'red-flag' | 'killed' | 'completed';
  killedAt?: string;              // ISO 8601 — set on discontinue
  completedAt?: string;           // ISO 8601 — set on complete
  stageChangedAt?: string;        // ISO 8601 — set on every stage change
  postLaunchReviewComplete?: boolean;
  postLaunchReviewDate?: string;

  // Gate dates
  targetLaunchDate?: string;       // ISO 8601 — exists in code
  projectedGateDates?: Record<number, string>;   // gate# → ISO 8601 projected date  (Phase 2)
  actualGateDates?: Record<number, string>;       // gate# → ISO 8601 actual date     (Phase 2)
  nextGateDate?: string;           // convenience field — next projected gate date     (Phase 2)
  actualLaunchDate?: string;       // ISO 8601                                         (Phase 2)

  // Financials
  financials?: ProjectFinancials;

  // People
  sponsor?: string;
  lead?: string;
  teamMembers?: PrismTeamMember[];

  // Canvas (AI-PRISM workflow)
  canvas?: ProjectCanvas;

  // Budget tracking (Phase 2 planned fields — not yet in type system)
  plannedCostByStage?: Record<string, number>;   // stage → planned cost
  actualCostByStage?: Record<string, number>;    // stage → actual cost to date
}

export interface ProjectFinancials {
  saleValue: number;                     // S — peak annual sales
  probabilityCommercialSuccess: number;  // Pc — NOT Ps (see §CLAUDE.md warning)
  probabilityTechnicalSuccess: number;   // Pt (derived: Pd × Pv)
  probabilityDevelopment: number;        // Pd
  probabilityValidation: number;         // Pv
  probabilityFeasibility: number;        // Pf (Gate 2 only)
  probabilityOverallSuccess: number;     // Ps = Pc × Pt — DERIVED, not input
  developmentCost: number;               // C
  validationCost: number;                // V
  devAndValidCost: number;               // D
  feasibilityCost: number;               // F (Gate 2 only)
  resourcesRemaining: number;            // PI denominator — remaining investment ONLY
  resourcesRemainingUnit: 'usd' | 'eur' | 'fte-months';
  npvi?: number;                         // New Product Vitality Index
  rdIntensity?: number;                  // R&D spend / revenue (NEW Phase 2)
  portfolioRevenue?: number;             // portfolio-level revenue (NEW Phase 2 — in settings)
}

export interface PrismTeamMember {
  id: string;
  name: string;
  role: string;
  allocationPercent?: number;
}

export interface ProjectCanvas {
  productDescription?: string;
  targetMarket?: string;
  valueProposition?: string;
  technicalApproach?: string;
  competitiveLandscape?: string;  // Required for MA3 + PA3 scoring
}
```

**Schema**: `PrismProjectSchema = z.object({ ... })` with every field typed. `killedAt`, `completedAt`, `stageChangedAt` as `z.string().optional()`.

### 3.2 PrismEvaluationModel

```typescript
export interface PrismEvaluation {
  id: string;
  projectId: string;
  createdAt: string;
  mode: 'individual' | 'group';
  raters: PrismRater[];
  calculations: PrismCalculations;
}

export interface PrismRater {
  id: string;
  name: string;                   // default "AI Run #N" for AI raters
  type: 'human' | 'ai-generated';
  scores: PrismRaterScores;       // sub-factor ID → score (0-10)
  reasoning?: Record<string, string>;  // sub-factor ID → AI explanation
  createdAt: string;
}

export interface PrismRaterScores {
  [subfactorId: string]: number;  // e.g. "PA1": 8
}

export interface PrismCalculations {
  criterionScores: Record<string, number>;  // criterion ID → weighted score
  totalScore: number;
  ps: number;                     // PRISM-derived Ps — output of lookup table
  psDisclaimer: true;             // always true — enforces disclaimer display
}

// For JSON paste parser
export const AiScoresJsonSchema = z.object({
  scores: z.record(z.number().min(0).max(10)),
  reasoning: z.record(z.string()).optional(),
});
```

**Group stats** (computed in component via `useMemo`, NOT stored in Zustand):

```typescript
export interface GroupStats {
  stdDevByCriterion: Record<string, number>;
  meanByCriterion: Record<string, number>;
  debateZones: string[];  // criterion IDs where σ > 1.5
}
// σ threshold of 1.5 is a UX design choice — label as such in UI
```

### 3.3 IdeaModel

```typescript
export interface PrismIdea {
  id: string;
  title: string;
  description?: string;
  submittedBy?: string;
  submittedAt: string;
  status: 'inbox' | 'under-review' | 'approved' | 'rejected';
  innovationType?: string;
  estimatedValue?: number;
  votes?: number;
}
```

### 3.4 Portfolio / PortfolioSettings

```typescript
export interface PortfolioSettings {
  name: string;
  resourceCapacityThreshold: number;   // max active projects before gridlock alert
  strategicBuckets: StrategicBucket[];
  npviLookbackYears: number;
  portfolioRevenue?: number;            // NEW Phase 2 — for R&D Intensity calc
  rdSpendAnnual?: number;               // NEW Phase 2 — for R&D Intensity calc
  referenceTtmDays?: number;            // NEW Phase 2 — benchmark for TTM KPI
}

export interface StrategicBucket {
  id: string;
  label: string;
  targetPercent: number;
  color?: string;
}
```

### 3.5 Gate Review (NEW Phase 2)

```typescript
export interface GateReview {
  id: string;
  projectId: string;
  gateNumber: number;
  scheduledDate: string;
  actualDate?: string;
  status: 'scheduled' | 'completed' | 'overdue';
  decision?: 'go' | 'kill' | 'hold' | 'recycle';
  rationale?: string;
  deliverables: GateDeliverable[];
  reviewers: GateReviewer[];
  minutesMarkdown?: string;
}

export interface GateDeliverable {
  id: string;
  label: string;
  required: boolean;
  complete: boolean;
}

export interface GateReviewer {
  name: string;
  role: string;
  signedOff: boolean;
  signedOffAt?: string;
}
```

### 3.6 Fuzzy Pay-Off Model (NEW Phase 2)

```typescript
export interface FuzzyPayoff {
  projectId?: string;   // optional — can be standalone calculator
  pessimisticNpv: number;
  mostLikelyNpv: number;
  optimisticNpv: number;
  // Computed outputs (pure functions in lib/fuzzy-payoff.ts)
  // rov: Real Option Value = possibilistic mean × success factor
  // successFactor: % of triangular distribution above zero
  // possibilisticMean: weighted mean per Collan et al. (2009)
}
```

---

## 4. Phase 2 Features

### Feature F-01: Pipeline Gridlock Alert

**Description**: Compute `activeProjects.length > portfolioSettings.resourceCapacityThreshold`. Surface as a warning badge on the Portfolio Dashboard header. Cooper documents that over-filling the pipeline is the #1 cause of NPD failure.

**Data model changes**: `resourceCapacityThreshold: number` in `PortfolioSettings` (default: 10). Already described in §3.4.

**UI components**:
- `components/dashboard/GridlockAlert.tsx` (new) — dismissible banner, `role="alert"`
- Modify `components/dashboard/PortfolioDashboard.tsx` — add `<GridlockAlert>` at top if threshold exceeded

**Acceptance criteria**:
- Alert renders when `activeProjects.length > threshold`
- Alert shows project count and threshold: "Pipeline at risk: 12 active projects (threshold: 10)"
- Alert is dismissible per session (not persisted)
- Alert uses `AlertTriangle` icon + text (never color-only)
- Threshold configurable in Settings → Portfolio

**Effort**: S (1-2 days)

---

### Feature F-02: Kill Rate Metric

**Description**: % of projects discontinued at each gate vs. advanced. Cooper documents that high-performing organizations kill 30–50% of projects in early stages. Low kill rate is a leading indicator of zombie project syndrome.

**Data model changes**: Derived from existing `status: 'killed'` + `stageChangedAt` fields. No new fields needed.

**Computation** (`src/lib/portfolio-metrics.ts`):
```typescript
export function calculateKillRate(projects: PrismProject[]): KillRateResult {
  // returns killCount, totalCount, killRate (%), and breakdown by gate
}
```

**UI components**:
- Add KPI card to Gate Health Dashboard
- Show kill rate % by gate in a small bar chart
- Benchmark annotation: "Best practice: 30–50% at Gates 1–2"

**Acceptance criteria**:
- Kill rate = (killed projects / (killed + completed + active)) × 100
- Broken down by gate number (1-5)
- Benchmark line at 30% shown on chart
- Shows "No data" gracefully with 0 killed projects

**Effort**: S (1-2 days)

---

### Feature F-03: Hit Rate Metric

**Description**: % of launched projects that met their financial objectives. Cooper data: only 44% of NPD projects achieve financial goals. Requires `postLaunchReviewComplete` flag and outcome field.

**Data model changes**:
- `postLaunchReviewComplete?: boolean` on `PrismProject`
- `postLaunchOutcome?: 'met-objectives' | 'missed-objectives' | 'exceeded-objectives'` on `PrismProject`

**UI components**:
- KPI card on Portfolio Dashboard
- Filter on Pipeline grid: "Show post-launch only"

**Acceptance criteria**:
- Hit rate = (projects with `met-objectives` or `exceeded-objectives`) / (projects with `postLaunchReviewComplete: true`)
- Shows "N/A" when fewer than 3 completed reviews
- Cooper benchmark annotation: "Industry average: 44%"

**Effort**: S (1-2 days)

---

### Feature F-04: Portfolio-on-a-Page

**Description**: Matrix view where rows = projects, columns = Stage-Gate stages, cells = date project entered that stage. Exec communication value at near-zero development cost.

**Data model changes**: `actualGateDates: Record<number, string>` (gate number → ISO date when project reached that gate). Populated on stage change. See §3.1.

**UI components**:
- `components/pipeline/PortfolioOnAPage.tsx` (new)
- Modify Pipeline page to add a "Portfolio View" tab (alongside Grid and Kanban)

**Acceptance criteria**:
- Table renders all non-killed projects as rows
- Columns: Discovery | Scoping | Business Case | Development | Testing | Launch | Post-Launch
- Cell content: date entered (formatted as MMM YYYY) or empty if not yet reached
- Current stage cell highlighted with amber left-border accent
- Exportable as CSV (reuse existing data management export)
- Responsive: horizontal scroll on mobile

**Effort**: S (2-3 days)

---

### Feature F-05: Fuzzy Pay-Off Calculator

**Description**: Triangular fuzzy number approach to real option valuation. Input: pessimistic/most-likely/optimistic NPV. Output: ROV, possibilistic mean, success factor (% positive outcomes). Complementary to ECV — used when cash flow uncertainty is high.

**Source**: Collan, Fullér & Mezei (2009). "A Fuzzy Pay-Off Method for Real Option Valuation."

**Data model changes**: `FuzzyPayoff` interface (§3.6). Optional per-project storage.

**Lib functions** (`src/lib/fuzzy-payoff.ts`):
```typescript
/**
 * Possibilistic mean of a triangular fuzzy number.
 * @see Collan et al. (2009). "A Fuzzy Pay-Off Method for Real Option Valuation."
 */
export function calculatePossibilisticMean(a: number, b: number, c: number): number

/**
 * Success factor = % of triangular distribution above zero.
 * @see Collan et al. (2009).
 */
export function calculateSuccessFactor(a: number, b: number, c: number): number

export function calculateRov(possibilisticMean: number, successFactor: number): number
```

**UI components**:
- `components/methodology/FuzzyPayoffCalculator.tsx` (new) — interactive "Try it" calculator
- Add to Methodology Hub as a standalone calculator page
- Optional: add "Fuzzy Pay-Off" tab to Project Detail

**Visual spec**:
- Three numeric inputs: Pessimistic / Most Likely / Optimistic NPV
- Triangle distribution visualization (simple SVG, not charting library)
- Output panel: possibilistic mean, success factor %, ROV
- Warning when pessimistic > 0: "All scenarios are positive — success factor = 100%"
- Warning when optimistic < 0: "All scenarios negative — project may not be viable"

**Acceptance criteria**:
- `calculatePossibilisticMean` passes Collan et al. example values
- `calculateSuccessFactor` returns 0 when all values negative, 1 when all positive
- Calculator renders without a project context (standalone tool)
- All three inputs validated: pessimistic ≤ most-likely ≤ optimistic (soft warning, not hard block)

**Effort**: M (1 week)

---

### Feature F-06: Stage-Gated Canvas Fields

**Description**: Canvas fields required at each gate vary by gate number. Enforce progressive completion via form validation.

**Gate requirements**:
| Gate | Required Canvas Fields |
|-|-|
| 1 (Idea Screen) | name + description |
| 2 (Scoping) | + targetMarket, valueProposition |
| 3 (Business Case) | + technicalApproach, competitiveLandscape |
| 4+ (Development) | all 5 fields |

**Data model changes**: `canvas?: ProjectCanvas` on `PrismProject` (§3.1). Already defined.

**UI components**:
- `components/prism/ProjectCanvas.tsx` (new) — see AI-PRISM plan §Phase 1 Item 1
- Modify `components/pipeline/ProjectDetailView.tsx` — add Canvas section above PRISM

**Visual spec** (document anatomy, not a standard form):
- `bg-[#fafaf8] dark:bg-slate-900/50` paper texture
- Playfair Display italic section markers with thin rules
- 5 `<Textarea>` fields via React Hook Form
- Auto-save via debounced `updatePrismProject` (no submit button)
- Default open if any field populated; collapsed with "Complete your project brief" CTA if empty
- Pre-filled with Robo-Crop example data on first use

**Acceptance criteria**:
- Missing required canvas fields for current gate shown as warnings (not blocking)
- Missing fields surface on Gate Health Dashboard as "Canvas incomplete"
- Auto-save fires after 600ms debounce (reconciled to shipped code in B-1, 2026-04-25 — previously 800ms in spec)
- Empty canvas state shows CTA with gate-specific guidance

**Effort**: M (1 week, combined with AI-PRISM canvas work)

---

### Feature F-07: On-Time Gate Rate

**Description**: % of projects that reached each gate by their projected date. Source: Kerssens-van Drongelen (1999) — "schedule adherence" is among the most-used internal business metrics.

**Data model changes**: `projectedGateDates?: Record<number, string>` and `actualGateDates?: Record<number, string>` on `PrismProject` (§3.1).

**Lib functions**:
```typescript
export function calculateOnTimeGateRate(projects: PrismProject[]): OnTimeGateResult {
  // returns onTimeCount, totalWithDates, rate %, breakdown by gate
}
```

**UI components**:
- KPI card on Portfolio Dashboard: "On-Time Gate Rate: 67%"
- Trend sparkline (last 12 months of gate reviews)
- Per-project indicator: green checkmark or red clock icon + text on ProjectCard

**Acceptance criteria**:
- Rate computed only for gates with both projected and actual dates
- "N/A" when fewer than 3 gates have date data
- Cooper benchmark: "Best-in-class: >80% on time" shown as annotation
- Date input in project edit form for each projected gate date

**Effort**: S (2-3 days)

---

### Feature F-08: Time-to-Market Tracker

**Description**: `targetLaunchDate` vs. `actualLaunchDate` per project. Portfolio-level TTM KPI vs. reference benchmark. Cooper: top firms are 40% faster to market.

**Data model changes**: `targetLaunchDate?: string`, `actualLaunchDate?: string` on `PrismProject` (§3.1). `referenceTtmDays?: number` in `PortfolioSettings`.

**Lib functions**:
```typescript
export function calculateTtmDays(project: PrismProject): number | null
export function calculateTtmVariance(project: PrismProject): number | null  // actual - target
export function calculatePortfolioAvgTtm(projects: PrismProject[]): number | null
```

**UI components**:
- KPI card: "Avg TTM: 18 months (target: 15 months)"
- Per-project TTM badge on ProjectCard and Pipeline grid
- Portfolio Dashboard panel with distribution histogram (Recharts `BarChart`)

**Acceptance criteria**:
- TTM = actualLaunchDate - stageChangedAt (first stage entry) in days
- Variance shown as +/- days with color+icon (over: red clock, on-time: green checkmark)
- Reference benchmark from `portfolioSettings.referenceTtmDays`
- Configurable in Settings → Portfolio

**Effort**: M (1 week)

---

### Feature F-09: Newness / Risk Matrix

**Description**: 3×3 grid of Technology Newness × Market Newness showing risk zones. Roberts & Berry (1985) Familiarity Matrix. Bubbles sized by resource requirement.

**Data model changes**: `technologyNewness?: 'base' | 'familiar' | 'new'` and `marketNewness?: 'base' | 'familiar' | 'new'` on `PrismProject` (§3.1). Both required for matrix plotting.

**UI components**:
- `components/portfolio/NewnessRiskMatrix.tsx` (new)
- Add as a tab on Portfolio page (alongside Bubble Chart, Strategic Buckets)

**Visual spec**:
- 3×3 grid using Recharts or lightweight SVG (visx deferred to Phase 3)
- Cells color-coded by risk zone: Low (green-tinted) → Moderate → High → Very High (red-tinted)
- Risk zone labels per Roberts & Berry: Low / Moderate / High / Very High
- Bubble size = `resourcesRemaining` from financials
- Hover: project name + ECV + PI tooltip
- Cooper quadrant labels: axes are "Technology Newness" (X) and "Market Newness" (Y)
- Gray-first — hovered bubble goes full amber

**Risk zone mapping**:
| Tech \ Market | Base | Familiar | New |
|-|-|-|-|
| Base | Low | Low | Moderate |
| Familiar | Low | Moderate | High |
| New | Moderate | High | Very High |

**Acceptance criteria**:
- Projects without both newness fields render as unplotted with a list below: "N projects missing newness data"
- Legend shows risk zones with color + text (never color-only)
- vitest-axe passes on rendered component
- Bubble click navigates to project detail

**Effort**: M (1-2 weeks)

---

### Feature F-10: Budget Variance Tracking

**Description**: `actualCostByStage` vs. `plannedCostByStage` per project. Budget overrun is a leading kill signal.

**Data model changes**: `plannedCostByStage?: Record<string, number>` and `actualCostByStage?: Record<string, number>` on `PrismProject` (§3.1).

**Lib functions**:
```typescript
export function calculateBudgetVariance(project: PrismProject): BudgetVarianceResult {
  // returns totalPlanned, totalActual, varianceAmount, variancePercent, byStage[]
}
```

**UI components**:
- Budget variance badge on ProjectCard: "+12% over" with icon
- Budget section in ProjectDetailView (edit mode)
- Portfolio Dashboard KPI: "Avg budget variance: +8%"

**Acceptance criteria**:
- Variance = (actualTotal - plannedTotal) / plannedTotal × 100
- Color+icon: over budget = red TrendingUp, on/under budget = green TrendingDown or neutral
- "No budget data" graceful empty state
- Stage-by-stage breakdown in project detail

**Effort**: S (2-3 days)

---

### Feature F-11: R&D Intensity Metric

**Description**: R&D spend / revenue as a portfolio-level KPI. Benchmarkable against specialty chemicals/materials industry (typically 2–5% per Fu et al. 2024).

**Data model changes**: `rdSpendAnnual?: number` and `portfolioRevenue?: number` in `PortfolioSettings` (§3.4).

**Computation** (`src/lib/portfolio-metrics.ts`):
```typescript
export function calculateRdIntensity(rdSpend: number, revenue: number): number
// Also: RDP = new product sales / rdSpend; NPM = gross margin / new product sales
```

**UI components**:
- KPI card: "R&D Intensity: 3.2% (industry range: 2–5%)"
- Input fields in Settings → Portfolio for `rdSpendAnnual` and `portfolioRevenue`
- Benchmark range annotation in UI

**Acceptance criteria**:
- Shows "Set in Settings → Portfolio" CTA when data not yet entered
- Industry benchmark band shown (2–5% specialty chemicals/materials)
- RDP and NPM computed alongside if data available

**Effort**: S (1-2 days)

---

### Feature F-12: Gate Review Formal Workflow

**Description**: Formal gate review with required deliverables checklist, reviewer sign-off, Go/Kill/Hold/Recycle decision with rationale, and auto-generated gate summary.

**Data model changes**: `GateReview` interface (§3.5). New slice: `src/store/gate-review-slice.ts`.

**Default deliverables by gate** (derived from Cooper/PDMA):
- Gate 1: Preliminary market assessment, Preliminary technical assessment
- Gate 2: Customer need analysis, Business case outline, Resource estimate
- Gate 3: Detailed market study, Detailed technical assessment, Full business case, Financial projections
- Gate 4: Test plan, Manufacturing plan, Launch plan
- Gate 5: Post-launch review plan, Commercialization assessment

**UI components**:
- `components/gates/GateReviewForm.tsx` (new)
- `components/gates/GateReviewSummary.tsx` (new) — read-only summary card
- Modify Gates page to show reviews per project per gate
- Decision buttons: Go / Kill / Hold / Recycle (segmented control, keyboard accessible)

**Visual spec**:
- Decision = "Go": `border-l-4 border-l-green-500` left accent + CheckCircle icon
- Decision = "Kill": use "Discontinue" microcopy, `border-l-4 border-l-red-500`
- Decision = "Hold": amber left accent + PauseCircle icon
- Decision = "Recycle": `border-l-4 border-l-[#1e3a5f]` + RotateCcw icon

**Acceptance criteria**:
- Gate review form accessible via project detail and gate health dashboard
- Deliverables checklist shows % complete
- Decision requires rationale text (min 20 chars) before save
- Completed review generates a summary view with all fields
- On-time gate rate (F-07) reads from `actualDate` on gate reviews
- Overdue detection: `scheduledDate` past + `status !== 'completed'`

**Effort**: M (1-2 weeks)

---

### Feature F-13: Project Editability (from project-edit-plan.md)

**Description**: Full edit mode for project detail pages with stage↔gate auto-linking, status workflow actions, team member editing, soft-delete with timestamps.

**Microcopy rules**:
- "Kill Project" → **"Discontinue"** everywhere in UI
- "Recycle" with tooltip: "Return to an earlier stage (Cooper's Recycle decision)"
- Delete requires name-match confirmation

**Status action matrix**:
| Current Status | Available Actions |
|-|-|
| active | Put On Hold, Raise Red Flag, Discontinue, Mark Complete, Recycle |
| on-hold | Reactivate, Discontinue |
| red-flag | Reactivate, Discontinue, Mark Complete |
| killed | Restore (within 30 days of `killedAt`) |
| completed | Reopen |

**New files**:
- `lib/stage-gate-linker.ts` — `getGateForStage()`, `getStageLabel()`
- `components/pipeline/ProjectStatusActions.tsx`
- `components/pipeline/TeamMemberEditor.tsx`

**Modified files**:
- `components/pipeline/ProjectDetailView.tsx` — edit mode toggle, form fields, destructive zone
- `types/prism-project.ts` — add `killedAt`, `completedAt`, `stageChangedAt`

**Edit mode details**:
- `useForm` pre-populated via `form.reset(project)` on entry
- Amber tint on editable areas: `bg-amber-50/20 ring-1 ring-amber-200/50 rounded-md`
- Stage `<Select>` auto-updates gate via `getGateForStage()`
- aria-live region: "Edit mode active" / "Edit mode exited"
- `window.beforeunload` handler when `formState.isDirty`
- Save: `PrismProjectSchema.safeParse` → toast first error on failure → `updatePrismProject`
- Destructive zone: `bg-red-50/40 border border-red-200/60 rounded-lg p-4 mt-6`
- Delete requires typing project name (trimmed, case-sensitive)
- Discontinue: sets `status: 'killed'` + `killedAt` timestamp — NOT `deletePrismProject`

**Acceptance criteria**:
- Edit mode toggle visible in project detail header
- Edit mode modifies top-level project fields only (name, description, stage, TRL, etc.); financial inputs are edited on the dedicated Financials page — this avoids the deep-merge risk with Zustand's Immer-based `Partial<PrismProject>` patches; read-only in view mode
- Stage change updates gate number via `getGateForStage`
- Discontinue saves timestamp; project restorable within 30 days
- Delete requires name confirmation; navigates away on success
- Zod validation on save; first error shown as toast

**Effort**: M (from project-edit-plan.md — ~430 LOC across 4 tasks)

---

### Feature F-14: AI-PRISM Workflow (from ai-prism-plan.md)

**Description**: Full AI-PRISM workflow: Project Canvas → AI Prompt Generator → AI Rater (JSON paste or manual) → Group Scoring Panel → Debate Zone Visualization.

**New components** (see ai-prism-plan.md for full visual specs):
- `components/prism/ProjectCanvas.tsx` (Item 1, ~140 LOC)
- `components/prism/PromptGeneratorModal.tsx` (Item 2, ~120 LOC)
- `components/prism/AddAiRaterModal.tsx` (Item 3, ~280 LOC)
- `components/prism/GroupScoringPanel.tsx` (Item 4, ~260 LOC)
- `components/prism/DebateZonePanel.tsx` (Item 5, ~120 LOC)

**Critical domain rule** (Cooper-reviewed): Do NOT average human + AI scores into a single pooled Ps. Show two independent Ps values side-by-side. Debate zones highlight divergence between human and AI, not pooled σ. σ threshold of 1.5 is a UX choice — label it as such.

**4-step workflow breadcrumb**: `Canvas ✓ → Prompt → AI Results → Compare`

**Progressive disclosure**: Individual mode is default. Group mode hidden until user opts in. Contextual callout (not a tour) on first visit. localStorage key: `prismos-group-mode-callout-dismissed`.

**AI rater JSON schema** (Zod validated):
```typescript
const AiScoresJsonSchema = z.object({
  scores: z.record(z.number().min(0).max(10)),
  reasoning: z.record(z.string()).optional(),
});
```

**PromptGeneratorModal visual**: `bg-[#0d1f35]` navy, `font-mono text-amber-400`, `>_ PRISM PROMPT ENGINE v1.0` header.

**Acceptance criteria**:
- Canvas auto-saves on 600ms debounce (reconciled to shipped code in B-1)
- Prompt modal stays open after copy (user needs to see it while switching tabs)
- JSON paste shows parse status: loading → success ("20/20 scores parsed") → error
- Manual entry tab mirrors existing PrismScoringForm pattern
- Mode toggle checks `formState.isDirty` before switching; shows confirmation
- Group panel shows both Human Ps and AI Ps independently, never averaged
- Debate zones only render with 2+ raters; <3 raters shows limited-data warning

**Effort**: M-L (see ai-prism-plan.md, ~1,300 LOC total across 4 phases)

---

### Feature F-15: UI Overhaul (from ui-overhaul-plan.md)

**Priority changes** (in execution order):

1. **Financial scaling** (MUST first): multiply all demo data financial fields ×1000. Update Robo-Picker ECV fixture test.
2. **Innovation type pie → horizontal bar**: Recharts `BarChart`, type name + count + %
3. **Bubble chart quadrant labels**: Cooper terms — Pearls / Bread & Butter / Oysters / White Elephants (NOT BCG Stars/Dogs). Use Recharts `<Customized>` SVG text.
4. **Pipeline grid tooltips**: shadcn Tooltip on PI, Ps, ECV column headers
5. **Stage funnel zeros**: `minPointSize={3}` + `<LabelList>` showing "0" on empty stages
6. **Navy sidebar**: Override CSS variables in `globals.css` — `--sidebar-background: #1e3a5f`, `--sidebar-foreground: #ffffff`
7. **Welcome banner dismiss**: localStorage `prismos-welcome-dismissed` flag
8. **KPI typography**: value `text-4xl font-black tabular-nums`, title `text-[#1e3a5f]`
9. **Project detail scores**: PRISM `text-5xl font-black`, ECV `text-4xl font-black`
10. **Strategic Buckets chart**: new `StrategicBucketsChart.tsx` — grouped horizontal BarChart

**Acceptance criteria**:
- `npm run test` passes after financial scaling (Robo-Picker fixture updated)
- Quadrant labels use Cooper terminology — never BCG
- Sidebar uses CSS variables (dark mode does not revert)
- No color-only status indicators anywhere

**Effort**: M (from ui-overhaul-plan.md — ~440 LOC, ~15 files)

---

## 5. UI/UX Requirements

### 5.1 Design System

**Typography**:
- Display / section headers: Playfair Display (serif), italic for canvas section markers
- Body / UI: Inter (sans-serif)
- Monospace (terminal modals): system-ui mono or `font-mono`

**Color palette**:
- Primary navy: `#1e3a5f` (sidebar bg, primary buttons, score displays)
- Deep navy (terminal): `#0d1f35`
- Amber accent: `#F59E0B` — verify WCAG AA on both white and dark before every use
- Status: green for on-track, red for at-risk — always paired with icon + text

**Left-border accents** (status encoding pattern):
```tsx
// Go decision
className="border-l-4 border-l-green-500 bg-green-50/30"
// At-risk / kill
className="border-l-4 border-l-red-500 bg-red-50/20"
// Hold
className="border-l-4 border-l-amber-400 bg-amber-50/20"
// Active edit
className="bg-amber-50/20 ring-1 ring-amber-200/50 rounded-md"
```

**Canvas / document sections**:
```tsx
className="bg-[#fafaf8] dark:bg-slate-900/50"  // paper texture
```

### 5.2 Dark Mode

Override CSS variables in `app/globals.css`:
- `--sidebar-background: #1e3a5f` in both `:root` and `.dark` — do not rely on Tailwind className alone
- All new components must use CSS variable tokens, not hardcoded hex where dark mode applies
- Terminal modal (`PromptGeneratorModal`) is explicitly dark regardless of system preference
- New components must be tested in dark mode before merge

### 5.3 Accessibility: WCAG AA

**Color + icon rule** (mandatory):
```tsx
// Required
<Badge className="bg-green-100 text-green-800">
  <CheckCircle className="h-3 w-3 mr-1" />On Track
</Badge>
// Forbidden
<div className="w-3 h-3 rounded-full bg-green-500" />
```

**Scoring button groups** (all 1-10 inputs):
```tsx
<div role="radiogroup" aria-label="{subfactor} score">
  {[1..10].map(n => (
    <button role="radio" aria-checked={score === n} onClick={() => setScore(n)}>{n}</button>
  ))}
</div>
```
Arrow left/right navigates within group. Tab moves between groups. No `<Slider>` or `<input type="range">` for any 1-10 scoring input.

**Error containers**:
```tsx
<div role="alert" aria-live="polite">{errorMessage}</div>
```

**Debate zones**: `<AlertTriangle className="h-3.5 w-3.5 shrink-0" />` + "High disagreement" text + color. Never color-only.

**Onboarding callout**: `<div role="status">` on banner. Dismiss button: `aria-label="Dismiss group mode introduction"`.

**Dialog focus**: Use shadcn `<Dialog>` — no custom focus management code.

**aria-live regions**: Edit mode entry/exit: `aria-live="polite"` region announces "Edit mode active" / "Edit mode exited".

### 5.4 Responsive Breakpoints

- Mobile: `<640px` — single column, horizontal scroll on tables
- Tablet: `640px–1024px` — two-column dashboard
- Desktop: `1024px+` — full dashboard layout
- Wide: `>1280px` — check KPI `text-4xl font-black` doesn't overflow 5-column grid; fall back to `text-3xl` if needed

Maximum content width: `max-w-screen-xl mx-auto w-full` on `<main>` in `AppShell`.

### 5.5 Chart Styling (Schwabish Gray-First)

- Default: all series in gray or muted palette
- Hover/selection: full amber highlight on selected project only
- Maximum 4-5 distinct hues per chart
- Amber `#F59E0B` is primary accent — verify WCAG AA contrast on both white and dark
- Never more than one "hot" color per chart

### 5.6 Microcopy Standards

| Wrong | Correct | Rule |
|-|-|-|
| "Kill Project" | "Discontinue" | Cooper's preferred term in UI |
| "Stars / Dogs" | "Pearls / White Elephants" | Cooper quadrant labels, not BCG |
| "Stage-Gate™" | "stage-gate process" | Trademark — use lowercase descriptively |
| Ps without disclaimer | "Ps approximation based on published validation data (Cooper, 2025). The exact algorithm was not disclosed." | Always show near any Ps output |
| TRL as string | "TRL 4 — Technology validated in lab" | Show TRL number + description |

**TRL descriptions** for `<Select>` labels:
1. Basic principles observed
2. Technology concept formulated
3. Experimental proof of concept
4. Technology validated in lab
5. Technology validated in relevant environment
6. Technology demonstrated in relevant environment
7. System prototype demonstration
8. System complete and qualified
9. Actual system proven in operational environment

---

## 6. Error Handling

### 6.1 Zod safeParse at Repo Boundaries

```typescript
// src/repo/local-storage.ts — required pattern for every read
const raw = localStorage.getItem(key);
if (!raw) return defaultValue;
const result = PrismProjectSchema.safeParse(JSON.parse(raw));
if (!result.success) {
  console.error('PrismOS: corrupt data at key', key, result.error);
  return defaultValue;  // graceful degradation to empty state
}
return result.data;
```

### 6.2 localStorage Write Safety

```typescript
try {
  localStorage.setItem(key, JSON.stringify(data));
} catch (e) {
  if (e instanceof DOMException && e.name === 'QuotaExceededError') {
    toast.error('Storage full. Export your data and clear old projects.');
  } else {
    toast.error('Failed to save. Please try again.');
  }
}
```

### 6.3 Toast Notifications (Sonner)

Every user action that mutates state must result in a toast:
- Success: `toast.success('Project saved.')`
- Validation failure: `toast.error('Save failed: ' + firstZodError)` — show first error only
- Storage full: `toast.error('Storage full. Export your data...')`
- Discontinue: `toast.success('Project discontinued. You can restore it within 30 days.')`
- Delete: `toast.success('Project deleted.')` — no undo (user confirmed with name match)

### 6.4 Corruption Recovery

On failed `safeParse` of localStorage:
1. Log the error with the schema path and raw value
2. Return empty/default state — do not throw
3. Show a non-blocking notice: "Some project data could not be loaded. Export and re-import to recover."

On JSON parse failure:
1. Catch `SyntaxError` before calling `safeParse`
2. Same graceful degradation pattern

### 6.5 Form Validation

All forms use React Hook Form + `@hookform/resolvers/zod`. Validation runs:
1. On blur (field level)
2. On submit (full form)
3. On save in edit mode (`PrismProjectSchema.safeParse` on merged result)

First error shown as toast. Inline field errors shown below inputs with `role="alert"`.

---

## 7. Testing Plan

### 7.1 Coverage Targets

| Target | Minimum | Notes |
|-|-|-|
| `src/lib/` | 100% | Financial tools — no exceptions |
| `src/store/` | 85% | All mutation paths |
| `src/components/` | 70% | Interaction flows |
| Accessibility | vitest-axe | Every component with status encoding |

### 7.2 Mandatory Fixture: Robo-Picker ECV

```typescript
// src/lib/__tests__/ecv.test.ts
describe('Robo-Picker ECV fixture (Cooper, 2025)', () => {
  it('matches published Gate 3 ECV', () => {
    // Values from spec §5.2 — ECV = $1,112,500 after ×1000 scaling
    // This test is the regression guard for all formula changes
    // DO NOT delete or modify this fixture
  });
});
```

After UI overhaul financial scaling (×1000), all Robo-Picker fixture assertions must be updated to reflect scaled values.

### 7.3 Test Categories

**Unit tests (`src/lib/__tests__/`)** — pure functions, no DOM:
- `ecv.test.ts` — all 5 gate formulas + Robo-Picker fixture
- `prism-calculator.test.ts` — `calculateGroupStats`: 3 raters, verify σ, verify debate zone at σ=1.5
- `portfolio-metrics.test.ts` — kill rate, hit rate, on-time gate rate, TTM, budget variance, R&D intensity
- `fuzzy-payoff.test.ts` — `calculatePossibilisticMean`, `calculateSuccessFactor`, `calculateRov` vs. Collan et al. example

**Integration tests (`src/store/__tests__/`)** — Zustand mutations:
- `project-slice.test.ts` — CRUD, stage change sets `stageChangedAt`, discontinue sets `killedAt`, restore clears it
- `gate-review-slice.test.ts` — create review, update decision, sign-off

**Component tests (`src/components/__tests__/`)** — React Testing Library + vitest-axe:
- `ProjectStatusActions.test.tsx` — all status transitions, AlertDialog confirm/cancel
- `ProjectCanvas.test.tsx` — auto-save debounce, gate-required field warnings
- `PortfolioOnAPage.test.tsx` — renders matrix, handles missing dates
- `NewnessRiskMatrix.test.tsx` — vitest-axe passes, unplotted projects listed
- `GroupScoringPanel.test.tsx` — mode toggle dirty-state check, independent Ps display
- `DebateZonePanel.test.tsx` — <2 raters shows warning, AlterTriangle icon present
- `GridlockAlert.test.tsx` — renders when threshold exceeded, dismisses

**Accessibility tests** (vitest-axe on every component with status encoding):
```typescript
import { axe } from 'vitest-axe';
it('has no accessibility violations', async () => {
  const { container } = render(<GridlockAlert ... />);
  expect(await axe(container)).toHaveNoViolations();
});
```

### 7.4 Gate-Specific ECV Test Pattern

```typescript
// Required: test all 5 gates for any ECV change
describe('calculateEcvForGate', () => {
  it('gate 5: S × Pc - C', () => { ... });
  it('gate 4: S × Pc × Pv - C × Pv - V', () => { ... });
  it('gate 3: S × Ps - C × Pt - V × Pd - D (Robo-Picker)', () => { ... });
  it('gate 2: full formula with Pf', () => { ... });
  it('gate 1: returns null', () => { ... });
});
```

---

## 8. Deployment

### 8.1 Vercel (Primary)

- Zero-config deployment on `git push` to `main`
- `NEXT_PUBLIC_USE_TURSO=false` for localStorage-only demo
- `NEXT_PUBLIC_USE_TURSO=true` + `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` for Turso path
- Vercel Analytics enabled (already in codebase)
- Free tier sufficient for open-source demo

### 8.2 Netlify (Secondary Support)

- `next.config.js` must not use Vercel-specific output options
- `@netlify/plugin-nextjs` handles App Router
- Same env var pattern

### 8.3 Build Verification

Before any PR merge:
```bash
npm run build       # zero TypeScript errors
npm run test        # all Vitest tests pass
git status --short | grep 09-competitive  # MUST return empty
```

TypeScript policy: no `as any`, no `@ts-ignore`, no `@ts-expect-error` except in test files testing invalid input. `"strict": true` in tsconfig.

### 8.4 Git Workflow

- Conventional commits: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`
- Feature branches off `main`
- PR description must include: feature implemented, test coverage added, accessibility verified
- Never commit `docs/reviews/09-competitive-landscape.md` (gitignored — verify before every PR)

### 8.5 Pre-Push Checklist

```bash
# 1. TypeScript
npm run build

# 2. Tests
npm run test -- --coverage

# 3. Security check
git status --short | grep 09-competitive
# Must return empty

# 4. Accessibility
# vitest-axe tests included in npm run test
```

---

## 9. Implementation Sequence

Recommended execution order to minimize merge conflicts:

**Wave 1 (parallel, no file conflicts)**:
- F-15 UI Overhaul — financial scaling first, then visual polish
- F-02 Kill rate + F-03 Hit rate (new KPI cards only, no file conflicts with existing)
- F-01 Gridlock Alert (new component, no conflicts)

**Wave 2 (parallel)**:
- F-13 Project Editability — owns `ProjectDetailView.tsx`; do not run parallel with AI-PRISM
- F-07 On-time gate rate + F-10 Budget variance (lib functions + KPI cards)

**Wave 3 (sequential)**:
- F-14 AI-PRISM — Phase 0 (types/schemas) → Phase 1 (canvas + AI rater) → Phase 2 (prompt + debate) → Phase 3 (group panel)
- Depends on F-13 completion (edit mode must be in before canvas is added to ProjectDetailView)

**Wave 4 (parallel)**:
- F-04 Portfolio-on-a-Page
- F-08 TTM Tracker
- F-09 Newness/Risk Matrix
- F-11 R&D Intensity

**Wave 5**:
- F-05 Fuzzy Pay-Off Calculator
- F-06 Stage-gated Canvas Fields (if not done in F-14)
- F-12 Gate Review Formal Workflow

---

## 10. Key Constraints and Warnings

### 10.1 Never Confuse Pc and Ps

`Pc` = probability of commercial success given technical success (input field). `Ps` = overall probability of success = `Pc × Pt` (derived, output of PRISM). Using PRISM's `ps` output as `Pc` input to ECV causes a 2× ECV error. `ProjectFinancials` has separate fields for both.

### 10.2 Gate-Specific ECV Formula Dispatch

Always check `project.gateNumber` before computing ECV. Use `calculateEcvForGate(gateNumber, financials)`. There is no "standard ECV."

### 10.3 Ps Lookup Table — Not Exact

`DEFAULT_PS_MODEL` is an approximation from 16 published calibration points. Cooper has not disclosed the exact algorithm. Always display the required disclaimer near any Ps output.

### 10.4 Score Inputs — No Sliders

All 1-10 score inputs use discrete button groups with `role="radiogroup"`. Never use `<Slider>` or `<input type="range">` for PRISM or gate criteria scoring.

### 10.5 Trademark

"Stage-Gate" is a registered trademark of Stage-Gate International. Use lowercase "stage-gate process" in descriptive text. Do not use it in prominent marketing copy.

### 10.6 Cooper's AI Scoring — Human and AI Are Separate Evaluators

In Group Scoring mode, human and AI Ps values are shown independently side by side. They are never averaged or pooled. The debate zone shows where human and AI disagree, not a pooled variance.

### 10.7 Productivity Index Denominator

`PI = ECV / resourcesRemaining` — remaining investment only, not total budget. `ProjectFinancials.resourcesRemaining` is the correct denominator field.

### 10.8 Report 09 Never Gets Committed

`docs/reviews/09-competitive-landscape.md` must never appear in a commit. Verify `git status` before every push. This file is gitignored.
