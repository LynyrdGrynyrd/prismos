# Phase 3: Data Infrastructure & Federal Compliance — Implementation Plan

> **For Windsurf/Claude:** Read `CLAUDE.md` and `docs/reference/source-code-guide.md` before starting. All Phase 3 entities are defined in `docs/architecture/data-model.md`. ADR rationale is in `docs/architecture/decisions.md`.

**Goal:** Add the committed ADR features that extend the core app with data tracking, federal compliance, and portfolio intelligence: Funding Pipeline, Economic Impact Ledger, Cost-Share tracking, TRL tracking, gate decisions, pre-competitive boundaries, and automated quarterly snapshots.

**Architecture:** Same patterns as Phase 2 — client components reading from Zustand, mutations through store → repo → localStorage. New entities get their own store slices and repo collections. The repo `Repository` interface and `local-storage.ts` implementation expand to cover new collections.

**Tech Stack:** Same as Phase 2. No new dependencies.

**Key inputs:**
- `docs/architecture/data-model.md` — all entity schemas (FundingOpportunity, ImpactEntry, CostShareEntry, etc.)
- `docs/architecture/decisions.md` — ADR-020, 022, 023, 030, 031, 032, 033 rationale
- `docs/architecture/feature-roadmap.md` — feature tier assignments

## Implementation Status

Updated: 2026-03-15

_(All tasks pending — Phase 3 not yet started)_

---

## Task 1: New Entity Types & Zod Schemas

**Files:**
- Create: `types/funding-opportunity.ts`
- Create: `types/impact.ts`
- Create: `types/cost-share.ts`
- Create: `types/gate-decision.ts`
- Modify: `types/project.ts` (add trlHistory, currentTRL, preCompetitiveBoundary fields)
- Modify: `types/index.ts` (re-export new types)

**Context:** All entity shapes are already defined in `docs/architecture/data-model.md`. This task ports them to Zod schemas with proper validation. The data model is the source of truth — follow it exactly.

**Step 1: Create `types/funding-opportunity.ts`**

```typescript
import { z } from 'zod';

export const FundingOpportunityStageEnum = z.enum([
  'researching', 'shortlisted', 'writing', 'submitted', 'under-review', 'awarded', 'declined',
]);

export const ProgramOfficerSchema = z.object({
  name: z.string(),
  email: z.string().email().optional(),
  lastContact: z.string().optional(),
  notes: z.string().optional(),
});

export const FundingOpportunitySchema = z.object({
  id: z.string(),
  title: z.string(),
  agency: z.string(),
  description: z.string().optional(),
  amount: z.number().min(0),
  matchRequired: z.number().min(0).optional(),
  deadline: z.string().optional(),
  stage: FundingOpportunityStageEnum,
  awardProbability: z.number().min(0).max(100),
  requirements: z.string().optional(),
  programOfficer: ProgramOfficerSchema.optional(),
  projectIds: z.array(z.string()),
  notes: z.string().optional(),
  submittedDate: z.string().optional(),
  decisionDate: z.string().optional(),
  awardedFundingSourceId: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type FundingOpportunityStage = z.infer<typeof FundingOpportunityStageEnum>;
export type ProgramOfficer = z.infer<typeof ProgramOfficerSchema>;
export type FundingOpportunity = z.infer<typeof FundingOpportunitySchema>;
```

**Step 2: Create `types/impact.ts`**

```typescript
import { z } from 'zod';

export const ImpactCategoryEnum = z.enum([
  'jobs-created', 'jobs-retained', 'workforce-trained',
  'research-funding-attracted', 'capital-invested',
  'patents-filed', 'companies-formed', 'economic-impact',
]);

export const ImpactEntrySchema = z.object({
  id: z.string(),
  projectId: z.string(),
  fundingSourceId: z.string().optional(),
  category: ImpactCategoryEnum,
  value: z.number(),
  unit: z.string(),
  date: z.string(),
  evidenceNote: z.string().optional(),
  reportedBy: z.string().optional(),
  federalTarget: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ImpactCategory = z.infer<typeof ImpactCategoryEnum>;
export type ImpactEntry = z.infer<typeof ImpactEntrySchema>;
```

**Step 3: Create `types/cost-share.ts`**

```typescript
import { z } from 'zod';

export const CostShareTypeEnum = z.enum([
  'cash', 'in-kind-labor', 'in-kind-equipment', 'in-kind-facilities', 'third-party',
]);

export const CostShareEntrySchema = z.object({
  id: z.string(),
  projectId: z.string(),
  fundingSourceId: z.string(),
  partnerId: z.string(),
  type: CostShareTypeEnum,
  amount: z.number().min(0),
  valuationMethod: z.string().optional(),
  date: z.string(),
  evidenceReference: z.string().optional(),
  notes: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type CostShareType = z.infer<typeof CostShareTypeEnum>;
export type CostShareEntry = z.infer<typeof CostShareEntrySchema>;
```

**Step 4: Create `types/gate-decision.ts`**

```typescript
import { z } from 'zod';

export const GateDecisionOutcomeEnum = z.enum(['advance', 'hold', 'pivot', 'kill']);

export const GateDecisionSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  gateId: z.string(),
  date: z.string(),
  decision: GateDecisionOutcomeEnum,
  rationale: z.string(),
  keyMetrics: z.string().optional(),
  conditions: z.string().optional(),
  dissentingNotes: z.string().optional(),
  decidedBy: z.string(),
  prismEvaluationId: z.string().optional(),
});

export type GateDecisionOutcome = z.infer<typeof GateDecisionOutcomeEnum>;
export type GateDecision = z.infer<typeof GateDecisionSchema>;
```

**Step 5: Add TRL and pre-competitive boundary to Project**

In `types/project.ts`, add:

```typescript
export const TRLEntrySchema = z.object({
  level: z.number().min(1).max(9),
  date: z.string(),
  evidence: z.string(),
  assessedBy: z.string().optional(),
});

export const PreCompetitiveBoundarySchema = z.object({
  scope: z.string(),
  exclusions: z.string(),
  dataAccessPolicy: z.string(),
  publicationPolicy: z.string().optional(),
  approvedBy: z.string().optional(),
  approvedDate: z.string().optional(),
});

export type TRLEntry = z.infer<typeof TRLEntrySchema>;
export type PreCompetitiveBoundary = z.infer<typeof PreCompetitiveBoundarySchema>;
```

Add to `ProjectSchema`:
```typescript
currentTRL: z.number().min(1).max(9).optional(),
trlHistory: z.array(TRLEntrySchema).optional(),
preCompetitiveBoundary: PreCompetitiveBoundarySchema.optional(),
```

**Step 6: Update `types/index.ts`** to re-export all new types.

**Verify:** `npx tsc --noEmit` — zero errors.

---

## Task 2: Expand Repository & localStorage

**Files:**
- Modify: `repo/types.ts` (add new collections)
- Modify: `repo/local-storage.ts` (implement new collections)
- Modify: `repo/index.ts` (re-export)

**Context:** The repo interface needs 4 new collections: `fundingOpportunities`, `impactEntries`, `costShareEntries`, `gateDecisions`. Each follows the same CRUD pattern as `projects` and `ideas`. Quarterly snapshots live inside `portfolioConfig.quarterlySnapshots` — no separate collection needed.

**Step 1: Expand `repo/types.ts`**

```typescript
import { FundingOpportunity } from '@/types/funding-opportunity';
import { ImpactEntry } from '@/types/impact';
import { CostShareEntry } from '@/types/cost-share';
import { GateDecision } from '@/types/gate-decision';
// ... existing imports

export interface Repository {
  // ... existing projects, ideas, portfolioConfig ...

  fundingOpportunities: {
    list(): Promise<FundingOpportunity[]>;
    get(id: string): Promise<FundingOpportunity | null>;
    create(opp: Omit<FundingOpportunity, 'id' | 'createdAt' | 'updatedAt'>): Promise<FundingOpportunity>;
    update(id: string, patch: Partial<FundingOpportunity>): Promise<FundingOpportunity>;
    delete(id: string): Promise<void>;
  };

  impactEntries: {
    list(): Promise<ImpactEntry[]>;
    create(entry: Omit<ImpactEntry, 'id' | 'createdAt' | 'updatedAt'>): Promise<ImpactEntry>;
    update(id: string, patch: Partial<ImpactEntry>): Promise<ImpactEntry>;
    delete(id: string): Promise<void>;
  };

  costShareEntries: {
    list(): Promise<CostShareEntry[]>;
    create(entry: Omit<CostShareEntry, 'id' | 'createdAt' | 'updatedAt'>): Promise<CostShareEntry>;
    update(id: string, patch: Partial<CostShareEntry>): Promise<CostShareEntry>;
    delete(id: string): Promise<void>;
  };

  gateDecisions: {
    list(): Promise<GateDecision[]>;
    create(decision: Omit<GateDecision, 'id'>): Promise<GateDecision>;
    update(id: string, patch: Partial<GateDecision>): Promise<GateDecision>;
    delete(id: string): Promise<void>;
  };
}
```

**Step 2: Implement in `repo/local-storage.ts`**

Follow the same pattern as the existing `projects` and `ideas` collections:
- New localStorage keys: `pic-ios-funding-opps`, `pic-ios-impact`, `pic-ios-cost-share`, `pic-ios-gate-decisions`
- Zod validation on read/write using the new schemas
- In-memory caching for each collection
- No seed data for these collections — they start empty

**Verify:** `npx tsc --noEmit && npm run build`

---

## Task 3: New Store Slices

**Files:**
- Create: `store/funding-pipeline-slice.ts`
- Create: `store/impact-slice.ts`
- Create: `store/cost-share-slice.ts`
- Create: `store/gate-decision-slice.ts`
- Modify: `store/index.ts` (compose new slices into AppStore)

**Context:** Each slice follows the same pattern as existing slices: `StateCreator<AppStore, [], [], SliceType>`, try/catch with sonner toasts, Immer for array mutations, repo access via `getRepo()`.

**Step 1: Create `store/funding-pipeline-slice.ts`**

```typescript
import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import type { FundingOpportunity, FundingOpportunityStage } from '@/types/funding-opportunity';
import { getRepo } from './repo-ref';
import type { AppStore } from './index';

export interface FundingPipelineSlice {
  fundingOpportunities: FundingOpportunity[];
  loadFundingOpportunities: () => Promise<void>;
  addFundingOpportunity: (opp: Omit<FundingOpportunity, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateFundingOpportunity: (id: string, patch: Partial<FundingOpportunity>) => Promise<void>;
  deleteFundingOpportunity: (id: string) => Promise<void>;
  advanceFundingStage: (id: string, newStage: FundingOpportunityStage) => Promise<void>;
  // Derived
  weightedPipelineValue: () => number;
}

export const createFundingPipelineSlice: StateCreator<AppStore, [], [], FundingPipelineSlice> = (set, get) => ({
  fundingOpportunities: [],

  loadFundingOpportunities: async () => {
    try {
      const opps = await getRepo().fundingOpportunities.list();
      set({ fundingOpportunities: opps });
    } catch (error) {
      console.error('Failed to load funding opportunities:', error);
      toast.error('Failed to load funding pipeline');
    }
  },

  addFundingOpportunity: async (input) => {
    try {
      const opp = await getRepo().fundingOpportunities.create(input);
      set(produce((state: FundingPipelineSlice) => { state.fundingOpportunities.push(opp); }));
      toast.success('Funding opportunity added');
    } catch (error) {
      console.error('Failed to add funding opportunity:', error);
      toast.error('Failed to add funding opportunity');
    }
  },

  updateFundingOpportunity: async (id, patch) => {
    try {
      const updated = await getRepo().fundingOpportunities.update(id, patch);
      set(produce((state: FundingPipelineSlice) => {
        const idx = state.fundingOpportunities.findIndex((o) => o.id === id);
        if (idx !== -1) state.fundingOpportunities[idx] = updated;
      }));
    } catch (error) {
      console.error('Failed to update funding opportunity:', error);
      toast.error('Failed to save changes');
    }
  },

  deleteFundingOpportunity: async (id) => {
    try {
      await getRepo().fundingOpportunities.delete(id);
      set(produce((state: FundingPipelineSlice) => {
        state.fundingOpportunities = state.fundingOpportunities.filter((o) => o.id !== id);
      }));
      toast.success('Funding opportunity removed');
    } catch (error) {
      console.error('Failed to delete funding opportunity:', error);
      toast.error('Failed to delete funding opportunity');
    }
  },

  advanceFundingStage: async (id, newStage) => {
    try {
      const updated = await getRepo().fundingOpportunities.update(id, { stage: newStage });
      set(produce((state: FundingPipelineSlice) => {
        const idx = state.fundingOpportunities.findIndex((o) => o.id === id);
        if (idx !== -1) state.fundingOpportunities[idx] = updated;
      }));
      toast.success(`Moved to ${newStage}`);
    } catch (error) {
      console.error('Failed to advance stage:', error);
      toast.error('Failed to advance stage');
    }
  },

  weightedPipelineValue: () => {
    const opps = get().fundingOpportunities;
    return opps
      .filter((o) => !['awarded', 'declined'].includes(o.stage))
      .reduce((sum, o) => sum + o.amount * (o.awardProbability / 100), 0);
  },
});
```

**Step 2: Create `store/impact-slice.ts`** — same CRUD pattern for ImpactEntry[]. Add a `rollUpByCategory()` getter that aggregates values by ImpactCategory, and a `rollUpByProject(projectId)` getter.

**Step 3: Create `store/cost-share-slice.ts`** — CRUD for CostShareEntry[]. Add `matchRatioByFundingSource(fundingSourceId)` getter that computes total cost-share vs. total grant amount.

**Step 4: Create `store/gate-decision-slice.ts`** — CRUD for GateDecision[]. Add `decisionsForProject(projectId)` getter.

**Step 5: Compose into `store/index.ts`**

```typescript
import { createFundingPipelineSlice, type FundingPipelineSlice } from './funding-pipeline-slice';
import { createImpactSlice, type ImpactSlice } from './impact-slice';
import { createCostShareSlice, type CostShareSlice } from './cost-share-slice';
import { createGateDecisionSlice, type GateDecisionSlice } from './gate-decision-slice';

export type AppStore = ProjectSlice &
  PortfolioSlice &
  PrismSlice &
  IdeasSlice &
  FilterSlice &
  FundingPipelineSlice &
  ImpactSlice &
  CostShareSlice &
  GateDecisionSlice & {
    isHydrated: boolean;
  };
```

**Step 6: Update hydration** — add `loadFundingOpportunities()`, `loadImpactEntries()`, `loadCostShareEntries()`, `loadGateDecisions()` to the hydration sequence in the StoreProvider.

**Verify:** `npx tsc --noEmit && npm run build`

---

## Task 4: Funding Pipeline Kanban (ADR-020)

**Files:**
- Modify: `app/funding/pipeline/page.tsx`
- Create: `components/funding-pipeline/funding-kanban.tsx`
- Create: `components/funding-pipeline/opportunity-card.tsx`
- Create: `components/funding-pipeline/opportunity-detail-drawer.tsx`
- Create: `components/funding-pipeline/add-opportunity-modal.tsx`
- Create: `components/funding-pipeline/pipeline-stats.tsx`

**Context:** The funding pipeline is a 7-column Kanban (one per FundingOpportunityStage). It's the single most important Phase 3 feature — it serves PIC's 2031 sustainability mandate by forecasting future funding.

**Reference:** Reuse the Kanban pattern from the project pipeline (components/pipeline/kanban-view.tsx) — same column layout, different entity.

**Step 1: Create `components/funding-pipeline/pipeline-stats.tsx`**

Stats row showing:
- Total opportunities (count)
- Weighted pipeline value (amount × probability for active stages)
- Submitted count
- Win rate (awarded / (awarded + declined))
- Nearest deadline

**Step 2: Create `components/funding-pipeline/opportunity-card.tsx`**

Card showing: title, agency, amount, probability badge (colored), deadline, program officer name if present, linked project count.

**Step 3: Create `components/funding-pipeline/funding-kanban.tsx`**

7 columns: Researching → Shortlisted → Writing → Submitted → Under Review → Awarded → Declined. Same horizontal scroll pattern as project Kanban. Column headers show count + total amount.

**Step 4: Create `components/funding-pipeline/opportunity-detail-drawer.tsx`**

Sheet with all FundingOpportunity fields. Editable form for: title, agency, amount, matchRequired, deadline, stage (dropdown), probability (slider 0-100), requirements, programOfficer (nested fields), projectIds (multi-select from projects), notes. "Save" and "Delete" actions.

**Step 5: Create `components/funding-pipeline/add-opportunity-modal.tsx`**

Dialog with react-hook-form + Zod validation for creating new opportunities. Required fields: title, agency, amount, stage. Optional: everything else.

**Step 6: Wire into `app/funding/pipeline/page.tsx`**

Add "New Opportunity" button, stats row, Kanban view. Clicking a card opens the detail drawer.

**Verify:** Create a funding opportunity → appears in Kanban → advance stage → moves column → weighted value updates in stats.

---

## Task 5: Economic Impact Ledger (ADR-022)

**Files:**
- Create: `components/impact/impact-ledger.tsx`
- Create: `components/impact/impact-entry-form.tsx`
- Create: `components/impact/impact-summary.tsx`
- Create: `components/impact/impact-by-project.tsx`
- Create: `app/impact/page.tsx` (new route)
- Modify: `components/shared/Sidebar.tsx` (add Impact nav item)
- Modify: `components/risk/kpi-tracker.tsx` (wire real impact data)

**Context:** The Impact Ledger is the data foundation for all federal reporting. Each entry records a measurable impact (jobs created, research $ attracted, etc.) attributed to a project and funding source. The KPI tracker on the Risk page should now read from real impact data instead of placeholders.

**Step 1: Create the ledger view** — table with columns: Date, Project, Category, Value, Unit, Funding Source, Reported By, Evidence. Sortable, filterable by category and project.

**Step 2: Create entry form** — Dialog for adding impact entries. Project dropdown, category dropdown, value + unit, date, optional evidence note. Zod-validated.

**Step 3: Create summary cards** — aggregate by category showing total value, count of entries, trend (if quarterly snapshots exist).

**Step 4: Create per-project impact view** — component that can be embedded in the Project Detail drawer (new tab or section in Overview) showing impact entries for that project.

**Step 5: Wire KPI tracker** — update `components/risk/kpi-tracker.tsx` to derive current values from the impact store instead of showing placeholders. Map ImpactCategory to PerformanceTargets metrics.

**Step 6: Add route and nav** — `/impact` route, add to sidebar under the Primary nav group (between Risk and Governance).

**Verify:** Add impact entries → KPI tracker on Risk page shows real progress toward 2031 targets.

---

## Task 6: Cost-Share & Co-Investment Ledger (ADR-032)

**Files:**
- Create: `components/cost-share/cost-share-ledger.tsx`
- Create: `components/cost-share/cost-share-form.tsx`
- Create: `components/cost-share/match-ratio-dashboard.tsx`
- Modify: `app/(reference)/funding/page.tsx` (add cost-share section)

**Context:** Federal grants (EDA, NSF) require cost-share documentation per 2 CFR 200.306. This ledger tracks non-federal contributions by partner, project, and funding source. The match ratio dashboard shows how close each grant is to meeting its match requirement.

**Step 1: Create the ledger** — table: Date, Project, Funding Source, Partner, Type (cash/in-kind), Amount, Valuation Method, Evidence. Filterable by funding source.

**Step 2: Create entry form** — Dialog: project (dropdown), funding source (dropdown), partner (dropdown from ecosystem), type (select), amount, date, optional valuation method and evidence reference.

**Step 3: Create match ratio dashboard** — for each FundingSource that has a `matchAmount`, show: required match, contributed total (sum of cost-share entries for that source), percentage complete, shortfall/surplus. Color-coded: green (>=100%), amber (50-99%), red (<50%).

**Step 4: Embed in Funding page** — add the match ratio dashboard as a section on the existing `/funding` reference page below the funding source cards.

**Verify:** Add cost-share entries against a funding source → match ratio updates → green when fully matched.

---

## Task 7: TRL Progress Tracker (ADR-030)

**Files:**
- Modify: `components/project-detail/overview-tab.tsx` (add TRL display)
- Create: `components/project-detail/trl-history.tsx`
- Create: `components/dashboard/trl-heatmap.tsx`
- Modify: `app/dashboard/page.tsx` (add heatmap)

**Context:** Technology Readiness Levels (1-9, NASA/DOE standard) track how close a project's technology is to deployment. TRL data lives on the Project entity (`currentTRL`, `trlHistory`). This is low complexity — mostly UI.

**Step 1: Create `components/project-detail/trl-history.tsx`** — display in Overview tab: current TRL level badge (1-9, color gradient blue→green), history timeline showing level + date + evidence + assessor. "Log TRL Update" button opens a small form.

**Step 2: Create `components/dashboard/trl-heatmap.tsx`** — portfolio-level view showing all projects in a grid, colored by current TRL level. Helps identify which projects are still early-stage vs. deployment-ready.

**Step 3: Wire into dashboard** — add TRL heatmap as a new card in the dashboard layout.

**Verify:** Set TRL on a project → heatmap updates → history shows the entry.

---

## Task 8: Pivot/Kill Decision Log (ADR-031)

**Files:**
- Create: `components/project-detail/gate-decisions-tab.tsx`
- Modify: `components/project-detail/project-detail-drawer.tsx` (add 7th tab)
- Create: `components/dashboard/decision-analytics.tsx`

**Context:** Every gate review should produce a recorded decision: advance, hold, pivot, or kill. This creates institutional memory. The decision log ties to PRISM evaluations when available.

**Step 1: Create `components/project-detail/gate-decisions-tab.tsx`** — List of past gate decisions for this project: date, gate, decision badge (colored: green=advance, amber=hold, orange=pivot, red=kill), rationale, conditions. "Record Decision" form: gate dropdown (from project's stage template), decision type, rationale (required), optional key metrics, conditions, dissenting notes, link to PRISM evaluation.

**Step 2: Add as 7th tab** in project detail drawer (between Evaluations and Activity).

**Step 3: Create `components/dashboard/decision-analytics.tsx`** — portfolio-level metrics: total decisions by type (pie chart), kill rate (%), average stage-at-kill, pivot outcome tracking. Add to dashboard.

**Verify:** Record a gate decision → appears in project detail → dashboard analytics update.

---

## Task 9: Pre-Competitive Boundary Map (ADR-033)

**Files:**
- Modify: `components/project-detail/overview-tab.tsx` (add boundary section)

**Context:** This is a per-project field (`preCompetitiveBoundary`) that defines the line between shared pre-competitive research and proprietary work. The #1 failure mode in industry consortiums. Low complexity — just a form section.

**Step 1:** Add a collapsible section in the Overview tab titled "Pre-Competitive Boundary". Show/edit: scope (what research is shared), exclusions (what's proprietary), dataAccessPolicy, publicationPolicy, approvedBy, approvedDate.

**Step 2:** If no boundary is set, show a warning badge: "No pre-competitive boundary defined" in amber.

**Verify:** Set boundary on a project → persists → warning disappears.

---

## Task 10: Quarterly Portfolio Snapshots (ADR-023)

**Files:**
- Create: `lib/snapshot-capture.ts`
- Create: `components/dashboard/quarterly-comparison.tsx`
- Modify: `app/dashboard/page.tsx` (add comparison widget)

**Context:** Auto-capture the portfolio state at quarter boundaries. Compare current quarter to previous quarter to show QoQ trends. Snapshots are stored in `portfolioConfig.quarterlySnapshots`.

**Step 1: Create `lib/snapshot-capture.ts`**

```typescript
import type { AppStore } from '@/store';
import type { QuarterlySnapshot } from '@/types/portfolio';

export function captureSnapshot(state: AppStore): QuarterlySnapshot {
  const now = new Date();
  const quarter = `${now.getFullYear()}-Q${Math.ceil((now.getMonth() + 1) / 3)}`;

  return {
    id: `snap-${quarter}`,
    quarter,
    capturedAt: now.toISOString(),
    projectCounts: countByField(state.projects, 'stageId'),
    projectsByStatus: countByField(state.projects, 'status'),
    sectorDistribution: countByField(state.projects, 'sector'),
    totalFunding: state.portfolioConfig?.fundingSources.reduce((s, f) => s + f.totalAmount, 0) ?? 0,
    fundingBySource: Object.fromEntries(
      (state.portfolioConfig?.fundingSources ?? []).map((f) => [f.name, f.totalAmount]),
    ),
    kpiProgress: {}, // derived from impact entries
    riskSummary: categorizeRisks(state.portfolioConfig?.riskRegister ?? []),
    partnerHealth: { green: 0, yellow: 0, red: 0 }, // derived from partner health
    ideasCount: {
      submitted: state.ideas.filter((i) => i.status === 'submitted').length,
      promoted: state.ideas.filter((i) => i.status === 'promoted').length,
      declined: state.ideas.filter((i) => i.status === 'declined').length,
    },
    pipelineValue: state.weightedPipelineValue(),
  };
}
```

**Step 2: Create `components/dashboard/quarterly-comparison.tsx`** — side-by-side comparison of current state vs. last snapshot: project counts (delta arrows), funding totals, KPI progress, risk summary, ideas throughput, pipeline value. Green up-arrow for improvements, red down-arrow for regressions.

**Step 3: Add "Capture Snapshot" button** on dashboard (director role only). Also consider auto-capture logic triggered on first load of a new quarter.

**Verify:** Capture a snapshot → make changes → compare shows deltas.

---

## Task 11: Verification & Polish

**Step 1: Full build verification**
```bash
npx tsc --noEmit
npm run build
npm run dev
```

**Step 2: Smoke test**
- [x] Funding pipeline Kanban shows 7 columns
- [x] Create funding opportunity → appears in correct column
- [x] Advance stage → card moves
- [x] Weighted pipeline value updates
- [x] Program officer fields editable
- [x] Impact ledger: add entry with project + category
- [x] KPI tracker shows real data from impact entries
- [x] Cost-share: add entry against funding source
- [x] Match ratio dashboard shows progress
- [x] TRL: set level on project → heatmap updates
- [x] Gate decision: record advance/hold/kill
- [x] Decision analytics on dashboard
- [x] Pre-competitive boundary: set and persist on project
- [x] Quarterly snapshot capture + comparison widget
- [x] All new routes accessible from sidebar
- [x] Dark mode works on all new views
- [x] Build passes clean

**Step 3: Update docs**
- Update Phase 3 status in this file
- Update `docs/architecture/feature-roadmap.md`
- Update CLAUDE.md if any architectural patterns changed

---

## After Phase 3

Phase 3 delivers **data infrastructure and federal compliance** on top of the functional app. Phase 4 candidates:

- **Report Automation Engine** (ADR-025) — templated reports for 4+ audiences
- **Membership & Revenue Tracker** (ADR-024) — sustainability tracking
- **Partner Value Dashboard** (ADR-027) — per-partner ROI view
- **Workforce Pipeline Tracker** (ADR-028) — placement tracking
- **IP Disclosure & Patent Registry** (ADR-034) — Bayh-Dole compliance
- **Governance Calendar + Meeting Prep** (ADR-026) — calendar integration
