> **Historical document (Phase 1 prompts).** File paths below use `src/`
> prefixes that no longer exist — PrismOS code lives at the repo root.
> Auth references (Clerk) replaced by Better Auth in Phase 4.

# PrismOS — Implementation Prompt Plan

> **Rule**: Layer-based ordering. Do not advance to the next layer until the previous is complete and tested.
> **Rule**: Every prompt ends with a work journal update instruction.

---

## Layer 1: Data & Types

### Prompt 1.1 — Fork & Scaffold

```
We are building PrismOS, an open-source innovation portfolio management platform.

CONTEXT: Read the full spec at `docs/plans/spec.md`. Read the work journal at `docs/plans/work_journal.md`.

TASK: Fork the `pic-innovationos` project (at C:\Users\jswanson\Projects\pic-innovationos) into a new repository called `prismos` (at C:\Users\jswanson\dyad-apps\prismos).

Steps:
1. Copy the pic-innovationos project to the new location
2. Initialize a fresh git repo
3. Update package.json: name → "prismos", version → "0.1.0", description, author, license → "MIT"
4. Strip PIC-specific domains — DELETE these directories/files entirely:
   - Bayh-Dole / IP disclosure components and types
   - Workforce placement components and types
   - Regional assets components and types
   - Membership records / revenue entries (PIC governance)
   - Cost-share ledger (grant-specific)
   - Any PIC-branded logos, names, or copy
5. Keep/preserve:
   - App Router structure, layouts, middleware
   - Repository abstraction (createRepo, localStorage, Turso)
   - Zustand slice pattern + Immer
   - Zod schema pattern
   - Clerk auth integration (keep but make optional)
   - Vitest configuration
   - shadcn/ui components
   - Recharts wrappers
   - Ideas pipeline
   - Project lifecycle (stages, tasks, risks, milestones)
6. Move docs from `AI-PRISM/docs/research/` and `AI-PRISM/docs/plans/` into `prismos/docs/`
7. Add `docs/research/09-competitive-landscape.md` to `.gitignore` — competitive intelligence must NOT be in the public repo
8. Verify `npm install` and `npm run build` succeed with zero errors
9. Verify `npm run test` — fix any broken tests from removed domains
10. Create initial commit: "feat: fork pic-innovationos as PrismOS scaffold"

Do NOT add any new features yet. This is a clean scaffold only.

FINAL STEP: Update `docs/plans/work_journal.md` with a summary of what was done, what was removed, what was kept, any issues encountered, and set status to "Layer 1: Data & Types — In Progress".
```

### Prompt 1.2 — Core Type Definitions

```
CONTEXT: Read `docs/plans/spec.md` sections 4 (Data Model) and 5 (Cooper Frameworks). Read `docs/plans/work_journal.md` for current status.

TASK: Define the core TypeScript interfaces and Zod schemas for PrismOS. These must match the spec exactly.

Create/update these files:
1. `src/types/portfolio.ts` — Portfolio, PortfolioSettings, StrategicBucket
2. `src/types/project.ts` — Project, ProjectStatus, StageGateStage, InnovationType, TeamMember, Stakeholder, ProjectFinancials
3. `src/types/prism.ts` — PrismEvaluation, Rater, CriterionScore, PrismCalculations, PsModelType, PsModelConfig, DEFAULT_PS_MODEL
4. `src/types/prism-criteria.ts` — PRISM_CRITERIA constant array with all 7 criteria and 20 sub-factors (weights from spec section 4.2)
5. `src/types/ecv.ts` — ECV-related types, formula variant enum
6. `src/types/gate.ts` — GateDecision, gate criteria types
7. `src/types/idea.ts` — Idea entity
8. `src/schemas/` — Corresponding Zod schemas for every type above, using safeParse pattern from pic-innovationos

Rules:
- Every TypeScript interface must have a matching Zod schema
- Use Zod discriminated unions where appropriate (do NOT use `.brand()` — it's Zod v4 only; we use v3)
- Export a barrel file `src/types/index.ts`
- Weight sums must be validated: criterion weights sum to 10, sub-factor weights sum to 10 per criterion
- Include JSDoc comments citing Cooper paper for each framework type
- Do NOT create any UI components or business logic yet

Verify: `npm run build` passes with zero TypeScript errors.

FINAL STEP: Update `docs/plans/work_journal.md` with what types were created, any deviations from spec, and current status.
```

### Prompt 1.3 — Demo Data

```
CONTEXT: Read `docs/plans/spec.md` section 7.4 (Demo Data). Read `docs/plans/work_journal.md`. Read the Cooper papers research findings in the spec appendix.

TASK: Create a pre-loaded sample portfolio with realistic demo data based on Bob Cooper's published case studies and validation data.

Create `src/data/demo-portfolio.ts` containing:

1. A portfolio with 6-8 sample projects spanning:
   - Different stages (discovery through post-launch)
   - Different innovation types (incremental, adjacent, transformational)
   - Different statuses (active, on-hold, one killed)
   - Varying PRISM scores (range from ~40 to ~85 out of 100)
   - Varying ECV (some positive, at least one negative)

2. Each project should have:
   - Realistic name and description (generic consumer/industrial products, NOT PIC-specific)
   - Full PRISM scoring (all 7 criteria × sub-factors) for at least 2 raters
   - Financial data (dev cost, commercialization cost, cash flows, discount rate)
   - At least one gate decision for projects past Stage 2
   - Pts and Pcs values

3. Strategic bucket targets: 30% incremental, 30% adjacent, 40% transformational

4. 2-3 ideas in the pipeline (submitted, under-review)

5. Use Cooper's published validation data points where possible:
   - Perplexity Pro average: 71.5% Ps (σ 5.7%)
   - DeepSeek average: 68.6% Ps (σ 5.0%)
   - Manager scorecard average: 64.8 pts (σ 8.7 pts)

The data must pass all Zod schema validations defined in Prompt 1.2.

FINAL STEP: Update `docs/plans/work_journal.md` with what demo data was created, how many projects, and any assumptions made.
```

---

## Layer 2: Core Logic

### Prompt 2.1 — PRISM Calculation Engine

```
CONTEXT: Read `docs/plans/spec.md` sections 5.1 (PRISM) and 4.2 (criteria/weights). Read `docs/plans/work_journal.md`. Read the types defined in `src/types/prism.ts` and `src/types/prism-criteria.ts`.

TASK: Implement the PRISM calculation engine as pure functions (no UI, no state, no side effects).

Create `src/lib/prism-calculator.ts` with these exported functions:

1. `calculateSubFactorAverage(raters: Rater[], criterionId: string, subFactorId: string): number`
   - Average a sub-factor score across all raters (0-10)

2. `calculateCriterionScore(raters: Rater[], criterionId: string): number`
   - Weighted average of sub-factor scores for one criterion (0-10)
   - Formula: Σ(sub_score × sub_weight) / Σ(sub_weight)

3. `calculateTotalPrismScore(raters: Rater[]): number`
   - Σ(criterion_score × criterion_weight) for all 7 criteria (0-100)

4. `calculatePs(prismScore: number, model: PsModelConfig): number`
   - Linear: max(0, min(100, slope × score + intercept))
   - Logistic: 100 / (1 + e^(-k × (score - midpoint)))
   - Lookup: linear interpolation between nearest table entries
   - Always clamped [0, 100]

5. `calculateGroupStats(raters: Rater[]): { means: Record<string, number>; stdDevs: Record<string, number>; debateZones: string[] }`
   - Per-criterion mean and standard deviation across raters
   - Debate zone: criterion IDs where σ > 1.5

6. `calculateAllPrism(evaluation: PrismEvaluation, psModel: PsModelConfig): PrismCalculations`
   - Orchestrator that calls all above functions and returns complete calculations

7. `assertWeightIntegrity(): void`
   - Runtime assertion that PRISM_CRITERIA weights sum to 10 and each sub-factor set sums to 10
   - Throws if violated

Rules:
- All functions must be pure (no side effects, no imports from Zustand/React)
- Handle edge cases: zero raters, all-zero scores, single rater (σ = 0)
- Use the PRISM_CRITERIA constant for weights (never hardcode weights in functions)
- Include inline comments citing Cooper paper for each formula

FINAL STEP: Update `docs/plans/work_journal.md` with what was implemented, any edge cases discovered, and current status.
```

### Prompt 2.2 — ECV & Financial Calculation Engine

```
CONTEXT: Read `docs/plans/spec.md` sections 5.2-5.4 (ECV, Risk-Return, Productivity Index). Read `docs/plans/work_journal.md`. Read `src/types/ecv.ts` and `src/types/project.ts`.

TASK: Implement all financial calculation functions as pure functions.

Create `src/lib/financial-calculator.ts` with these exported functions:

1. `calculatePV(cashFlows: { year: number; amount: number }[], discountRate: number): number`
   - Σ(CF / (1 + r)^year)

2. `calculateEcvStandard(pts: number, pv: number, devCost: number, commCost: number): number`
   - ECV = Pts × PV - (D + C)

3. `calculateEcvTwoFactor(pts: number, pcs: number, pv: number, devCost: number, commCost: number): number`
   - ECV = [(PV × Pcs - C) × Pts] - D

4. `calculateRmFactor(probability: number, iterations: number): number`
   - RM_Factor = (1/N) × (1-P) / (1 - P^(1/N))
   - Guard: N=0 → error, N=1 → 1, P=0 → special case, P=1 → 0

5. `calculateEcvAgile(revenue: number, probability: number, cost: number, iterations: number): number`
   - ECV = R × P - C × RM_Factor

6. `calculateRiskReturnRatio(probability: number, revenue: number, cost: number): number`
   - RR = (P × R - C) / C
   - Guard: C=0 → Infinity → return null

7. `calculateRiskReturnAgile(probability: number, revenue: number, cost: number, iterations: number): number`
   - RR = [N × (P × R - RM_Factor × C)] / C

8. `calculateProductivityIndex(ecv: number, resourcesRemaining: number): number`
   - PI = ECV / Resources_remaining
   - Guard: resources=0 → null

9. `calculateNpvi(launchedProducts: { launchDate: string; annualRevenue: number }[], totalAnnualSales: number, lookbackYears?: number): number`
   - % of total sales from products launched in last N years (default 5)
   - Returns 0-100

10. `calculateTechProbability(factors: { techGap: number; complexity: number; uncertainty: number; teamCompetency: number }): number`
    - Formula: `clamp(9.0 × mean(factors) + 5.5, 0, 100)` (Cooper Table 2, research/02)
    - Returns percentage (0-100)
    - Note: This is an ORPHANED function from §5.10 — must be implemented here, not just tested (Red Team R2)

11. `calculateAllFinancials(project: ProjectFinancials, psModel: PsModelConfig, prismScore: number, gateNumber: number): ProjectFinancials`
    - Orchestrator: calculates PV, all ECV variants (gate-specific based on gateNumber), RR, PI, populates derived fields
    - NOTE: gateNumber parameter added per Architect R2 review — required for gate-specific ECV formula selection

Rules:
- All functions pure, no side effects
- Division by zero → return null (not NaN, not Infinity)
- Probabilities are 0-1 (not 0-100) — convert PRISM Ps (0-100) to 0-1 at call site
- Include JSDoc with Cooper citation for each formula

FINAL STEP: Update `docs/plans/work_journal.md` with what was implemented, edge case handling decisions, and current status.
```

### Prompt 2.3 — Portfolio Analytics Engine

```
CONTEXT: Read `docs/plans/spec.md` sections 5.5-5.8 (Strategic Buckets, Gates, NPVI, Dynamic ECV). Read `docs/plans/work_journal.md`. Read existing types and calculators.

TASK: Implement portfolio-level analytics as pure functions.

Create `src/lib/portfolio-analytics.ts` with these exported functions:

1. `calculateBucketAllocation(projects: Project[], buckets: StrategicBucket[]): { bucketId: string; targetPercent: number; actualPercent: number; projectCount: number; totalEcv: number }[]`
   - Groups active projects by innovationType into buckets
   - Calculates actual % vs. target %

2. `rankByProductivityIndex(projects: Project[]): { projectId: string; pi: number; rank: number }[]`
   - Sorts active projects by PI descending

3. `detectPipelineGridlock(projects: Project[], availableResources: number): { utilization: number; overloaded: boolean; killCandidates: string[] }`
   - Sum resource demand across active projects
   - Flag overloaded if demand > supply
   - Kill candidates = lowest PI projects that would bring utilization under 100%

4. `calculateGateHealth(projects: Project[]): { totalGates: number; killRate: number; avgMustMeetPassRate: number; gatesWithTeeth: boolean }`
   - % of gate decisions that resulted in kill/recycle
   - Cooper benchmark: gates with teeth should kill >20% of projects

5. `buildEcvTimeSeries(project: Project): { gate: number; date: string; ecv: number }[]`
   - Extract ECV snapshots from gate decisions
   - Returns chronological series for charting

6. `generateBubbleChartData(projects: Project[]): { id: string; name: string; x: number; y: number; size: number; color: string; stage: string }[]`
   - x = PRISM score (0-100)
   - y = ECV
   - size = dev cost
   - color = innovation type

7. `generatePortfolioKpis(projects: Project[], ideas: Idea[]): { activeProjects: number; totalPipelineValue: number; avgPs: number; highRiskCount: number; pendingIdeas: number; portfolioNpvi?: number }`

Rules:
- Pure functions only
- Handle empty arrays gracefully (return zeroed results, not errors)
- Projects with status 'killed' or 'completed' excluded from active calculations unless specified

FINAL STEP: Update `docs/plans/work_journal.md` with what was implemented and current status.
```

### Prompt 2.4 — Zustand Store & State Management

```
CONTEXT: Read `docs/plans/spec.md` sections 3.2 (repo abstraction), 7.1 (localStorage). Read `docs/plans/work_journal.md`. Read existing Zustand slice patterns in the codebase (inherited from pic-innovationos fork). Read the calculators in `src/lib/`.

TASK: Implement the Zustand store with slices for PrismOS.

Create/update these store files:

1. `src/store/portfolio-slice.ts`
   - State: portfolio (Portfolio), projects (Project[]), ideas (Idea[])
   - Actions: CRUD for portfolio, projects, ideas
   - Action: promoteIdea(ideaId) → creates project from idea
   - Hydration: load from repo on mount, Zod validate

2. `src/store/prism-slice.ts`
   - State: active evaluation context
   - Actions: createEvaluation, addRater, updateScore, deleteEvaluation
   - Derived: auto-recalculate PrismCalculations on any score change (via Immer)

3. `src/store/financial-slice.ts`
   - State: active project financials
   - Actions: updateFinancials, addCashFlow, removeCashFlow
   - Derived: auto-recalculate all ECV variants on change

4. `src/store/settings-slice.ts`
   - State: psModel (PsModelConfig), theme ('light' | 'dark'), tourCompleted (boolean)
   - Actions: updatePsModel, toggleTheme, completeTour
   - Persist to localStorage separately from portfolio data

5. `src/store/index.ts`
   - Combined store using Zustand's slice pattern
   - Immer middleware for immutable updates
   - Persist middleware for localStorage
   - Shallow selectors exported for each slice

Rules:
- No `window.confirm` or `window.alert` in store actions
- All calculations happen via imported pure functions from `src/lib/`
- Store actions never call repo directly — use a `sync` action pattern that writes to both state and repo
- Demo data loaded on first visit (no existing localStorage key)
- Zod safeParse on every hydration from localStorage

FINAL STEP: Update `docs/plans/work_journal.md` with store architecture decisions and current status.
```

---

## Layer 3: Tests

### Prompt 3.1 — Calculation Unit Tests

```
CONTEXT: Read `docs/plans/spec.md` section 9 (Testing Plan). Read `docs/plans/work_journal.md`. Read the calculators in `src/lib/prism-calculator.ts`, `src/lib/financial-calculator.ts`, and `src/lib/portfolio-analytics.ts`.

TASK: Write comprehensive unit tests for ALL calculation functions. These are the highest-priority tests — the math MUST be correct.

Create these test files:

1. `src/lib/__tests__/prism-calculator.test.ts`
   - Test each function individually
   - Edge cases: zero raters, all-zero scores, all-ten scores, single rater
   - Verify weight integrity assertion
   - Verify Ps clamping [0, 100] for all three models
   - Verify logistic model produces S-curve shape (test at 5 points)
   - Verify lookup model interpolates correctly between table entries
   - Test group stats: known mean/σ values, debate zone detection at σ = 1.4 (no) vs 1.6 (yes)

2. `src/lib/__tests__/financial-calculator.test.ts`
   - Test PV with known discount rate and cash flows (verify against manual calculation)
   - Test all three ECV variants with known inputs
   - **MANDATORY: Robo-Picker ECV fixture** — Gate 3, S=$8,000K, Pd=0.625, Pv=0.80, Pc=0.60, D=$600K, V=$700K, C=$500K → expected ECV=$1,112.5K exactly (from Cooper 2023 EMR paper, research/02). If this test fails, the ECV engine is wrong. NOTE: Previous inputs (S=$6.2M, Pd=0.65, Pv=0.80, Pc=0.50, D=$1.0M, V=$0.5M, C=$0.2M) were WRONG and would produce $183K — corrected per R2 financial review.
   - Test gate-specific formulas: Gate 2 (with Pf), Gate 3, Gate 4, Gate 5 — verify different formulas produce different results for same project
   - Test RM-Factor edge cases: N=1, P=0, P=1, P=0.5/N=10
   - Test Risk-Return with C=0 guard (return null, not Infinity)
   - Test Productivity Index with zero resources guard (return null)
   - Test NPVI with products spanning the 5-year lookback boundary
   - Test NPVI with total-revenue=0 guard (return null)
   - Verify ECV can be negative (valid result)
   - Test Tech Probability formula: 9.0 × Mean + 5.5 with clamp(0,100)
   - **Test Pc vs Ps disambiguation**: verify PRISM Ps output is NOT accidentally used as Pc input in any ECV calculation
   - See `docs/reviews/05-financial-modeling.md` for 5 additional worked test cases with exact arithmetic

3. `src/lib/__tests__/portfolio-analytics.test.ts`
   - Test bucket allocation with projects across all types
   - Test PI ranking (verify sort order)
   - Test gridlock detection: under capacity, at capacity, over capacity
   - Test gate health with known kill rates
   - Test bubble chart data generation
   - Test KPI generation with empty portfolio

Use the demo data from `src/data/demo-portfolio.ts` as test fixtures where appropriate.

Coverage target: 100% line coverage on all three calculator files.

Run: `npm run test` — all tests must pass.

FINAL STEP: Update `docs/plans/work_journal.md` with test counts, coverage results, and any bugs found/fixed in calculators.
```

### Prompt 3.2 — Store & Schema Tests

```
CONTEXT: Read `docs/plans/spec.md` section 9. Read `docs/plans/work_journal.md`. Read the Zustand store files in `src/store/`.

TASK: Write unit tests for Zustand store slices and Zod schemas.

Create these test files:

1. `src/store/__tests__/portfolio-slice.test.ts`
   - CRUD operations on projects (create, read, update, delete)
   - Idea promotion (idea → project)
   - Hydration from localStorage with valid data
   - Hydration with corrupted data (falls back to empty state)

2. `src/store/__tests__/prism-slice.test.ts`
   - Create evaluation, add raters, update scores
   - Verify calculations auto-recalculate on score change

3. `src/store/__tests__/financial-slice.test.ts`
   - Update financials, add/remove cash flows
   - Verify ECV recalculates on change

4. `src/schemas/__tests__/schema-validation.test.ts`
   - Every Zod schema: valid data passes, invalid data rejects
   - Test schema migration (old format → new format if applicable)
   - Test weight sum validation (criterion weights sum to 10)

Coverage target: 85%+ on store files (async hydration paths are hard to cover), 100% on schemas.

Run: `npm run test` — all tests must pass.

FINAL STEP: Update `docs/plans/work_journal.md` with test counts, coverage, and current status.
```

---

## Layer 4: Integration / API

### Prompt 4.1 — Repository Abstraction & Server Actions

```
CONTEXT: Read `docs/plans/spec.md` sections 3.2 and 7 (data handling). Read `docs/plans/work_journal.md`. Read the existing repo abstraction pattern inherited from pic-innovationos.

TASK: Adapt the repository abstraction for PrismOS's data model.

1. Update `src/repo/local-repo.ts`:
   - CRUD for: portfolios, projects, prismEvaluations, ideas, gateDecisions
   - localStorage key: `prismos-portfolio-v1`
   - Zod safeParse on read
   - JSON serialization on write

2. Update `src/repo/turso-repo.ts` (for opt-in Turso users):
   - Same interface as local-repo
   - SQL schema for all entities (CREATE TABLE statements)
   - Server actions for each CRUD operation

3. Update `src/repo/repo-factory.ts`:
   - `createRepo()` checks `NEXT_PUBLIC_USE_TURSO`
   - Returns appropriate implementation

4. Create `src/repo/__tests__/repo.test.ts`:
   - Test suite runs against localStorage repo
   - Full CRUD roundtrip for each entity
   - Verify Zod validation on corrupted reads

5. Import/Export:
   - `src/lib/import-export.ts`: exportToJson(), importFromJson(), exportToCsv(), importFromCsv()
   - JSON: full portfolio state roundtrip
   - CSV: flat project table with PRISM scores and ECV

FINAL STEP: Update `docs/plans/work_journal.md` with repo changes, SQL schema decisions, and current status.
```

### Prompt 4.2 — AI Prompt Generation

```
CONTEXT: Read `docs/plans/spec.md` section on AI integration (prompt-only). Read `docs/plans/work_journal.md`. Read the existing AI prompt generation in the original AI-PRISM app at `C:\Users\jswanson\dyad-apps\AI-PRISM\src\` (look for prompt-related components).

TASK: Implement the structured AI prompt generation system.

Create `src/lib/prompt-generator.ts` with:

1. `generatePrismPrompt(project: Project, evaluation: PrismEvaluation): string`
   - Structured prompt that includes project context, current scores, and asks AI to evaluate using PRISM criteria
   - Follows Cooper's recommendation: "Use AI-PRISM as an additional evaluator"
   - Includes the 7 criteria with descriptions so any LLM can score them

2. `generatePortfolioAnalysisPrompt(projects: Project[]): string`
   - Prompt for AI to analyze the full portfolio: balance, gaps, kill candidates, resource allocation

3. `generateGateReviewPrompt(project: Project, gate: number): string`
   - Prompt for AI to evaluate a project at a specific gate with must-meet and should-meet criteria

4. `copyToClipboard(text: string): Promise<void>`
   - Utility with fallback for older browsers

Each prompt should include:
- Clear role instruction ("You are an NPD portfolio analyst using Cooper's frameworks...")
- Structured data (project details, scores, financials)
- Specific output format requested (JSON scores, narrative analysis, or both)
- Cooper attribution and methodology reference

FINAL STEP: Update `docs/plans/work_journal.md` with prompt templates created and current status.
```

---

## Layer 5: UI / Presentation

### Prompt 5.1 — Design System & Layout

```
CONTEXT: Read `docs/plans/spec.md` section 6 (UI/UX Specification). Read `docs/plans/work_journal.md`.

TASK: Implement the "Warm Executive" design system and app layout.

1. Design tokens — update `tailwind.config.ts`:
   - Colors: navy-800 primary, amber-500 accent, emerald/rose/slate semantic
   - Typography: Inter (or system sans), tabular-nums for data
   - Custom shadows and border-radius for the executive feel

2. App layout — `src/app/app/layout.tsx`:
   - Sidebar navigation with icons (Dashboard, Pipeline, Portfolio, Gates, Ideas, Methodology, Settings)
   - Collapsible on mobile (hamburger menu)
   - Header: PrismOS logo, dark mode toggle, breadcrumbs
   - Footer: Cooper attribution, GitHub link, version

3. Landing page — `src/app/page.tsx`:
   - Hero: "PrismOS" + one-line value prop + "Launch App" CTA
   - Feature cards: PRISM scoring, ECV calculator, portfolio visualization, methodology hub
   - Cooper attribution section with citation
   - GitHub + MIT license badge
   - Responsive: mobile-first

4. Dark mode: Tailwind `dark:` variants, toggle persisted in settings store

5. PWA manifest: `public/manifest.json` with PrismOS name, icons, theme color (navy)

Do NOT build feature pages yet — just the shell, navigation, and landing page.

FINAL STEP: Update `docs/plans/work_journal.md` with design system choices, layout decisions, and current status.
```

### Prompt 5.2 — Portfolio Dashboard

```
CONTEXT: Read `docs/plans/spec.md` sections 6.1-6.2. Read `docs/plans/work_journal.md`. Read existing dashboard patterns from the pic-innovationos fork. Read `src/lib/portfolio-analytics.ts` for data functions.

TASK: Build the portfolio dashboard at `/app`.

Components to create:

1. `PortfolioKpiCards` — 5 cards in a responsive grid:
   - Active Projects (count, indigo)
   - Total Pipeline Value (sum of ECV, emerald)
   - Average Ps (mean probability of success, amber)
   - High Risk Count (projects with Ps < 40%, rose)
   - Pending Ideas (ideas count, slate)
   - Use the KPI card pattern from pic-innovationos

2. `StageFunnelChart` — bar chart showing project count by stage
   - Stage-based coloring (lighter → darker as projects advance)
   - Recharts BarChart, memo'd

3. `InnovationTypePieChart` — donut/pie showing project distribution by type
   - Colors match strategic bucket colors
   - Show actual % vs target % if buckets configured

4. `PortfolioBubbleChart` — scatter plot:
   - X axis: PRISM score (0-100)
   - Y axis: ECV ($)
   - Bubble size: dev cost
   - Bubble color: innovation type
   - Click bubble → navigate to project detail
   - Direct labels on bubbles (project name), no separate legend

5. `RecentActivityFeed` — last 10 actions (project created, scored, gate decision)

6. Demo data banner: "Exploring with sample data. [Start Fresh] [Import Your Own]"

All charts use Schwabish gray-first principle: minimal chrome, data-forward, annotation-integrated.

FINAL STEP: Update `docs/plans/work_journal.md` with components built, any design deviations, and current status.
```

### Prompt 5.3 — PRISM Scoring View

```
CONTEXT: Read `docs/plans/spec.md` sections 5.1 (PRISM) and 6 (UI/UX). Read `docs/plans/work_journal.md`. Reference the original AI-PRISM app at `C:\Users\jswanson\dyad-apps\AI-PRISM\src\` for radar chart pattern (but NOT sliders — use discrete 1-10 button groups per spec).

TASK: Build the PRISM scoring interface at `/app/projects/[id]` (scoring tab).

Components to create:

1. `PrismScoringForm` — main scoring container:
   - Toggle: Individual / Group mode
   - Accordion for each of 7 criteria (expand first by default)
   - Per sub-factor: discrete 1-10 button group (NOT sliders — research shows sliders degrade accuracy) + description tooltip
   - Mobile layout: two rows (1-5 / 6-10) to meet 44px WCAG touch target minimum
   - Real-time score display per criterion (weighted average)
   - Total PRISM score prominently displayed (0-100)

2. `PrismRadarChart` — 7-axis radar showing criterion scores. **This is a SUPPLEMENTAL visualization** (place in a collapsible panel or secondary tab). The primary scoring view is the criterion list with button groups and live weighted totals. Do NOT make the radar chart the main interface.
   - If group mode: overlay individual rater profiles as semi-transparent
   - Memo'd Recharts RadarChart

3. **PHASE 2 — DO NOT BUILD IN PHASE 1**: `GroupScoringPanel` (group/multi-rater mode deferred)
   - Phase 1 is individual scoring only
   - Divergence waterfall chart is also Phase 2

4. `PsDisplay` — probability of success indicator:
   - Large percentage display with progress bar
   - Model indicator: "Linear model (configurable in Settings)"
   - Color: green ≥ 60%, amber 40-60%, red < 40%

5. `ScenarioManager` — create/switch/rename/delete scoring scenarios per project

Use discrete 1-10 button groups for scoring (NOT sliders). Reference AI-PRISM's radar chart and layout patterns but replace all slider inputs with button groups. Two-row layout (1-5 / 6-10) on mobile for 44px minimum touch targets.

FINAL STEP: Update `docs/plans/work_journal.md` with components built, what was ported from AI-PRISM, and current status.
```

### Prompt 5.4 — Financial Modeling View

```
CONTEXT: Read `docs/plans/spec.md` sections 5.2-5.4. Read `docs/plans/work_journal.md`. Read the existing financial components from AI-PRISM and InnovationOS-Demo.

TASK: Build the financial modeling interface within `/app/projects/[id]` (financials tab).

Components to create:

1. `FinancialsForm`:
   - Dev cost (D), Commercialization cost (C), Discount rate inputs
   - Pts input (auto-populated from PRISM Ps, but overridable)
   - Pcs input (manual — commercial probability, separate from technical)
   - Planned iterations (N) input for Agile ECV

2. `CashFlowTable`:
   - Year + Amount columns, add/delete rows
   - Inline editing
   - Auto-calculate PV at bottom

3. `EcvDashboard` — card grid showing all calculated values:
   - ECV Standard (primary, largest card)
   - ECV Two-Factor
   - ECV Agile (if N > 0)
   - Risk-Return Ratio
   - Productivity Index
   - Color: green if positive, red if negative, muted if N/A

4. **PHASE 2 — DO NOT BUILD IN PHASE 1**: `RmFactorSlider` (Agile ECV UI is deferred)

5. `EcvFormulaReference` — expandable panel showing which formula variant is active with the actual math and current values plugged in

FINAL STEP: Update `docs/plans/work_journal.md` with components built and current status.
```

### Prompt 5.5 — Portfolio Management Views

```
CONTEXT: Read `docs/plans/spec.md` sections 5.5-5.8. Read `docs/plans/work_journal.md`.

TASK: Build the portfolio-level management views.

1. `/app/projects` — Pipeline View:
   - **PHASE 1: Grid view ONLY** (sortable/filterable table). Kanban is deferred to Phase 2.
   - **DO NOT BUILD Kanban in Phase 1**: columns = stages (Discovery → Launch), cards = projects — PHASE 2
   - Grid: sortable/filterable table with key metrics (PRISM, Ps, ECV, PI, stage, type)
   - Toggle between kanban and grid
   - Multi-select filtering (stage, type, status, lead)
   - Port best patterns from pic-innovationos and InnovationOS-Demo

2. `/app/portfolio` — Portfolio Analysis:
   - Strategic Buckets panel: target vs. actual allocation, bar chart comparison
   - Productivity Index ranking table (sorted by PI descending)
   - Risk-Return scatter plot (x = risk/cost, y = return, bubble size = investment)
   - Pipeline gridlock indicator: resource utilization gauge, kill candidates list

3. `/app/gates` — Gate Health Dashboard:
   - Gate decision log (table: project, gate #, date, decision, scores)
   - Must-meet checklist template (configurable per gate)
   - Should-meet scoring form
   - Kill rate metric with Cooper benchmark (>20% = "gates with teeth")
   - Go/Kill/Hold/Recycle decision entry

4. `/app/ideas` — Ideas Pipeline:
   - Submission form (title, description, submitter)
   - Review queue with basic scoring
   - "Promote to Project" action
   - Status tracking (submitted → under-review → promoted/declined)

FINAL STEP: Update `docs/plans/work_journal.md` with all views built and current status.
```

### Prompt 5.6 — Methodology Hub & AI Prompt Tab

```
CONTEXT: Read `docs/plans/spec.md` sections 5.1-5.10 (all Cooper frameworks + complementary frameworks). Read `docs/plans/work_journal.md`.

TASK: Build the interactive methodology hub at `/app/methodology` and the AI prompt generation tab.

1. `/app/methodology` — hub page with cards for each framework:
   - PRISM: what it is, why it matters, the 7 criteria with weights, Ps conversion, Cooper citation, "Try it →" link to scoring
   - ECV (Standard): theory, formula with interactive example, citation, "Try it →"
   - ECV (Two-Factor): theory, formula difference, when to use, "Try it →"
   - ECV (Agile/RM-Factor): theory, novel contribution, interactive N-slider demo, "Try it →"
   - Productivity Index: theory, ranking logic, "Try it →"
   - Strategic Buckets: theory, allocation strategy, benchmark splits, "Try it →"
   - Gates with Teeth: theory, must-meet vs should-meet, kill rate benchmarks, "Try it →"
   - NPVI: theory, calculation, industry benchmarks, "Try it →"

   ALSO build these complementary framework pages (from spec §5.9 — marked must-have):
   - Design Thinking: how it feeds VoC into PRISM Criteria 1 & 5, "Try it →" link to scoring
   - Jobs-to-Be-Done (JTBD): Ulwick's opportunity score formula, backs PRISM Criterion 5
   - Lean Startup: Build-Measure-Learn maps to Agile-Stage-Gate sprints
   - Innovation Ambition Matrix (Nagji & Tuff, HBR 2012): academic source for 70:20:10 rule

   Each page:
   - 1-2 paragraphs of theory (why this matters for innovation portfolio management)
   - The formula rendered clearly (use LaTeX-style or well-formatted HTML)
   - Cooper paper citation with year
   - "Try it →" button linking to the relevant app feature

2. AI Prompt tab (within project detail view):
   - Three prompt types: PRISM evaluation, portfolio analysis, gate review
   - Preview the generated prompt in a formatted code block
   - Copy-to-clipboard button with success toast
   - Note: "Paste this prompt into Claude, ChatGPT, Gemini, or any LLM"

FINAL STEP: Update `docs/plans/work_journal.md` with methodology pages created and current status.
```

### Prompt 5.7 — Guided Tour & Settings

```
CONTEXT: Read `docs/plans/spec.md` sections on guided tour and settings. Read `docs/plans/work_journal.md`.

TASK: Build the guided tour and settings page.

1. Guided Tour (first visit):
   - Use driver.js for the guided tour (NOT shepherd.js which is AGPL, NOT react-joyride — per dep security audit)
   - 5 steps targeting: dashboard KPIs, pipeline view, PRISM scoring, ECV cards, methodology hub
   - "Skip" and "Next" controls
   - On complete: set tourCompleted in settings store
   - Never shows again after dismissed

2. `/app/settings` page:
   - Ps Model Configuration:
     - Radio: Linear / Logistic / Lookup Table
     - Linear: slope + intercept inputs (defaults pre-filled)
     - Logistic: k + midpoint inputs
     - Lookup: editable table of score → Ps mappings
     - Live preview: mini chart showing the conversion curve
     - Disclaimer text about approximation
   - Portfolio Settings:
     - Strategic bucket targets (editable percentages, must sum to 100)
     - Default discount rate
     - NPVI lookback period (default 5 years)
   - Data Management:
     - Export JSON / Import JSON buttons
     - Export CSV button
     - "Load Demo Data" / "Clear All Data" with confirmation
   - Theme toggle (also in header)
   - About: version, license, Cooper attribution, GitHub link

FINAL STEP: Update `docs/plans/work_journal.md` with what was built and current status.
```

### Prompt 5.8 — Polish, PWA & Deploy

```
CONTEXT: Read `docs/plans/spec.md` sections on deployment, PWA, analytics. Read `docs/plans/work_journal.md`.

TASK: Final polish and deployment preparation.

1. PWA:
   - Service worker (next-pwa or custom)
   - Offline support (app shell caching)
   - manifest.json with PrismOS branding, navy theme color
   - App icons (generate from a simple prism/diamond SVG)

2. Vercel Analytics:
   - Install @vercel/analytics
   - Add Analytics component to root layout
   - No custom events needed for v1

3. i18n scaffold:
   - Install next-intl
   - Create `messages/en.json` with all UI strings extracted
   - Wrap app in IntlProvider
   - Do NOT translate — just extract strings for future localization

4. SEO & meta:
   - Open Graph tags for LinkedIn sharing (title, description, image)
   - Twitter card meta tags
   - Favicon and apple-touch-icon

5. README.md:
   - Project description and Cooper attribution
   - Screenshot/GIF of dashboard
   - Quick start (npm install, npm run dev)
   - "Deploy your own" section with Vercel button
   - Environment variables for Turso/Clerk (optional)
   - MIT license
   - Contributing guidelines (brief)

6. Final checks:
   - `npm run build` — zero errors
   - `npm run test` — all pass, coverage targets met
   - Lighthouse audit: target 90+ on all metrics
   - Mobile responsive: test at 375px, 768px, 1280px
   - Dark mode: verify all views
   - Demo data: verify sample portfolio loads correctly on fresh visit

7. Deploy to Vercel
8. Verify live URL works

FINAL STEP: Update `docs/plans/work_journal.md` with deployment URL, final status, Lighthouse scores, and set status to "Phase 1 Complete — Ready for Cooper Outreach".
```

---

## Phase 1 Verification (BLOCKING — run before deploy)

### Prompt 6.1 — Ps Regression Verification — PRE-COMPLETED

> **STATUS: DONE.** This verification was completed independently before implementation began.
> See `docs/research/14-ps-reconstruction.md` for the full analysis.
> Python artifacts: `Desktop/Keep/Ebooks/BobCooper/08-AI-in-NPD/_analysis/`
>
> **Results**: OLS on 11 direct observations gives `Ps = 1.2255 × score - 22.56` (R²=0.9969, RMSE=0.505).
> Lookup table (RMSE=0.213) confirmed as best default. Old coefficients (1.29, -27.61) confirmed worse.
> Spec and CLAUDE.md already updated with correct values.
>
> **The coding agent should skip this prompt and proceed to Phase 2.**

Original prompt (retained for reference):

```
CONTEXT: Read `docs/plans/spec.md` Appendix C (Math Verification Checklist). Read `docs/plans/work_journal.md`. Read Cooper's PRISM paper at `C:\Users\jswanson\Desktop\Keep\Ebooks\BobCooper\08-AI-in-NPD\Cooper-2024-AIPRISM.pdf`.

TASK: Verify the Ps linear regression coefficients against Cooper's published data.

1. Extract ALL data points from the Cooper PRISM paper where both PRISM score and Ps (probability of success) are mentioned or can be inferred
2. Plot these data points
3. Run OLS regression on the 16 published data points. Expected: slope≈1.223, intercept≈-22.35 (R²≈0.9978). The OLD coefficients (1.29, -27.61) are DEPRECATED — do NOT use them.
4. If coefficients differ, update DEFAULT_PS_MODEL in the codebase
5. Also fit a logistic model to the same data — determine k and midpoint for the logistic option
6. Verify: 7 criteria (not 6), 20 sub-factors (not 18) — reconcile any discrepancy with current implementation
7. Document findings

FINAL STEP: Update `docs/plans/work_journal.md` with verification results, any coefficient changes, and sub-factor reconciliation.
```

---

## Phase 2 Prompts (Full Cooper Frameworks)

> These extend Phase 1. Execute only after Phase 1 is deployed and verified.

### Prompt 7.1 — ECV Agile RM-Factor Deep Implementation

```
CONTEXT: Read `docs/plans/spec.md` section 5.2. Read `docs/plans/work_journal.md`. Read the existing ECV Agile calculator in `src/lib/financial-calculator.ts`.

TASK: Enhance the Agile ECV feature with the full interactive experience.

1. Create a dedicated "Agile ECV Explorer" view (or tab within financials):
   - Side-by-side comparison: Standard ECV vs. Agile ECV
   - Interactive N-iterations slider (1-20) with real-time ECV and RR recalculation
   - Chart: ECV vs. N (shows diminishing returns of additional iterations)
   - Chart: RM-Factor vs. N (shows risk mitigation curve)
   - Annotations explaining why more iterations reduce risk (Cooper's argument)

2. Risk-Return scatter plot (portfolio view):
   - X: adjusted risk (incorporates RM-Factor for agile projects)
   - Y: return (ECV or revenue)
   - Toggle: standard vs. agile-adjusted view

FINAL STEP: Update `docs/plans/work_journal.md`.
```

### Prompt 7.2 — Strategic Buckets & NPVI

```
CONTEXT: Read `docs/plans/spec.md` sections 5.5 and 5.7. Read `docs/plans/work_journal.md`.

TASK: Implement full strategic buckets management and NPVI tracking.

1. Strategic Buckets manager (in settings or portfolio view):
   - Define custom bucket categories (default: incremental/adjacent/transformational)
   - Set target allocation % per bucket (must sum to 100)
   - Visual: stacked bar showing target vs. actual allocation
   - Alert when any bucket is >10% off target
   - Industry benchmark comparison (Cooper's published splits)

2. NPVI Tracker:
   - Input: launch date and annual revenue per completed project
   - Auto-calculate NPVI (% of total sales from products launched in last 5 years)
   - Dashboard gauge: current NPVI vs. Cooper benchmark (25-32%)
   - Trend chart if historical data available

FINAL STEP: Update `docs/plans/work_journal.md`.
```

### Prompt 7.3 — Dynamic ECV Time-Series & Quarterly Snapshots

```
CONTEXT: Read `docs/plans/spec.md` sections 5.8 and portfolio snapshot feature. Read `docs/plans/work_journal.md`.

TASK: Implement ECV evolution tracking and portfolio snapshots.

1. Dynamic ECV Time-Series (per project):
   - Capture ECV snapshot at each gate decision
   - Line chart: ECV over time/gates
   - Annotation: what changed at each gate (new information, revised probabilities)
   - Color: green if trending up, red if trending down

2. Quarterly Portfolio Snapshots:
   - Auto-capture or manual "Take Snapshot" button
   - Stores: project counts by stage, total pipeline value, bucket allocation, avg Ps, risk summary
   - Comparison view: current vs. any past snapshot
   - Trend charts: key metrics over quarters

FINAL STEP: Update `docs/plans/work_journal.md`.
```

---

## Phase 3 Prompts (Platform Polish)

### Prompt 8.1 — Pipeline Gridlock Detector

```
CONTEXT: Read `docs/plans/spec.md` section on pipeline gridlock. Read `docs/plans/work_journal.md`.

TASK: Build the pipeline gridlock detection and resource management view.

1. Resource input: total available R&D resources (headcount or budget)
2. Per-project resource demand (already in project financials)
3. Utilization gauge: demand / supply × 100%
4. Kill recommendation engine:
   - When overloaded, rank projects by PI ascending
   - Show "kill candidates" that would bring utilization under 100%
   - "What if" toggle: temporarily exclude projects to see impact
5. Timeline view: resource demand by quarter (Gantt-style)

FINAL STEP: Update `docs/plans/work_journal.md`.
```

### Prompt 8.2 — PDF Report Generation

```
CONTEXT: Read `docs/plans/spec.md` on reporting. Read `docs/plans/work_journal.md`.

TASK: Implement portfolio report generation.

1. Report template: portfolio summary suitable for a gate meeting or board review
2. Sections: KPI summary, pipeline status, bubble chart, strategic bucket allocation, top projects by PI, risk summary, gate decisions this period
3. Generate as printable HTML (styled for print media)
4. Optional: PDF via browser print or a library like @react-pdf/renderer
5. "Generate Report" button in portfolio view

FINAL STEP: Update `docs/plans/work_journal.md`.
```

### Prompt 8.3 — Final Polish & Documentation

```
CONTEXT: Read `docs/plans/spec.md` sections on deployment and self-hosting. Read `docs/plans/work_journal.md`.

TASK: Final polish across all phases.

1. Verify all features work end-to-end with demo data
2. Run full test suite — fix any failures
3. Lighthouse audit — address any scores below 90
4. Update README with:
   - Complete feature list
   - Screenshots of all major views
   - Architecture diagram (mermaid)
   - Self-hosting guide (Turso + Clerk setup)
   - Contributing guidelines
5. Create CHANGELOG.md with Phase 1-3 entries
6. Tag release: v1.0.0
7. Deploy final version to Vercel
8. Verify live URL

FINAL STEP: Update `docs/plans/work_journal.md` with final status: "PrismOS v1.0.0 — Complete. Ready for Bob Cooper outreach and LinkedIn post."
```
