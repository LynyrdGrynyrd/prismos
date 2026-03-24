# Phase 4: Reporting, Ecosystem & Workforce — Implementation Plan

> **For Windsurf/Claude:** Read `CLAUDE.md` and `docs/reference/source-code-guide.md` before starting. All entity schemas are in `docs/architecture/data-model.md`. ADR rationale is in `docs/architecture/decisions.md`.

**Goal:** Complete all remaining committed ADR features: report automation, membership & revenue tracking, partner value dashboard, workforce pipeline, IP disclosure registry, governance calendar, and regional asset map. After Phase 4, every committed ADR (020-035) will be implemented.

**Architecture:** Same patterns as Phases 2-3. New entities get types → repo collections → store slices → UI components. Report generation is client-side (assemble from store data, render to printable HTML, export via browser print). Governance calendar is a lightweight event list (no external calendar sync in Phase 4 — that's Phase 5+).

**Tech Stack:** Same as previous phases. No new dependencies.

**Key inputs:**
- `docs/architecture/data-model.md` — entity schemas (MembershipRecord, RevenueEntry, WorkforcePlacement, IPDisclosure, RegionalAsset)
- `docs/architecture/decisions.md` — ADR-024, 025, 026, 027, 028, 034, 035

## Implementation Status

Updated: 2026-03-15

- Task 1 complete — new Phase 4 entity types and Zod schemas are implemented under `types/` and exported via `types/index.ts`.
- Task 2 complete — repository collections, localStorage persistence, seed data, Zustand slices, and hydration wiring are implemented and verified with `npx tsc --noEmit` and `npm run build`.
- Task 3 complete — the `/revenue` route, sustainability gauge, membership tracker, revenue ledger, and sidebar navigation are implemented and verified with `npx tsc --noEmit` and `npm run build`.
- Task 4 complete — the `/workforce` route, workforce dashboard, placement tracker, university breakdown, and KPI tracker workforce integration are implemented and verified with `npx tsc --noEmit` and `npm run build`.
- Task 5 complete — the partner detail drawer, partner value summary, and partner-linked project/impact/workforce/membership views are implemented and verified with `npx tsc --noEmit` and `npm run build`.
- Task 6 complete — the `/ip` route, disclosure registry, Bayh-Dole dashboard, disclosure form, and per-project IP panel in project detail are implemented and verified with `npx tsc --noEmit` and `npm run build`.
- Task 7 complete — the `/assets` route, regional asset directory, search/filter controls, add-asset form, and sidebar navigation are implemented and verified with `npx tsc --noEmit` and `npm run build`.
- Task 8 complete — the governance overview/calendar/upcoming tabs, event form, meeting prep workflow, and snapshot-linked prep deltas are implemented and verified with `npx tsc --noEmit` and `npm run build`.
- Task 9 complete — the `/reports` route, template selector, report builder, data assembler, preview/print flow, and generated report persistence are implemented and verified with `npx tsc --noEmit` and `npm run build`.
- Task 10 complete — final verification and docs refresh are complete; Phase 4 now covers all committed ADRs through ADR-035.

---

## Task 1: New Entity Types & Zod Schemas

**Files:**
- Create: `types/membership.ts`
- Create: `types/workforce.ts`
- Create: `types/ip-disclosure.ts`
- Create: `types/regional-asset.ts`
- Create: `types/governance-event.ts`
- Create: `types/report-template.ts`
- Modify: `types/index.ts` (re-export new types)

**Step 1: Create `types/membership.ts`**

```typescript
import { z } from 'zod';

export const MembershipTierEnum = z.enum(['cornerstone', 'investing', 'associate', 'community']);
export const MembershipStatusEnum = z.enum(['active', 'pending-renewal', 'lapsed', 'prospect']);
export const RevenueSourceEnum = z.enum(['membership', 'fee-for-service', 'grant', 'sponsorship', 'other']);

export const MembershipRecordSchema = z.object({
  id: z.string(),
  partnerId: z.string(),
  tier: MembershipTierEnum,
  annualFee: z.number().min(0),
  startDate: z.string(),
  renewalDate: z.string(),
  status: MembershipStatusEnum,
  notes: z.string().optional(),
});

export const RevenueEntrySchema = z.object({
  id: z.string(),
  source: RevenueSourceEnum,
  amount: z.number(),
  date: z.string(),
  partnerId: z.string().optional(),
  fundingSourceId: z.string().optional(),
  description: z.string().optional(),
});

export type MembershipTier = z.infer<typeof MembershipTierEnum>;
export type MembershipStatus = z.infer<typeof MembershipStatusEnum>;
export type RevenueSource = z.infer<typeof RevenueSourceEnum>;
export type MembershipRecord = z.infer<typeof MembershipRecordSchema>;
export type RevenueEntry = z.infer<typeof RevenueEntrySchema>;
```

**Step 2: Create `types/workforce.ts`**

```typescript
import { z } from 'zod';

export const PlacementTypeEnum = z.enum(['intern', 'co-op', 'full-time', 'apprentice', 'training']);
export const PlacementOutcomeEnum = z.enum(['hired', 'continued-research', 'patent-contribution', 'completed', 'withdrew']);

export const WorkforcePlacementSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: PlacementTypeEnum,
  projectId: z.string().optional(),
  partnerId: z.string().optional(),
  universityPartnerId: z.string().optional(),
  startDate: z.string(),
  endDate: z.string().optional(),
  outcome: PlacementOutcomeEnum.optional(),
  notes: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type PlacementType = z.infer<typeof PlacementTypeEnum>;
export type PlacementOutcome = z.infer<typeof PlacementOutcomeEnum>;
export type WorkforcePlacement = z.infer<typeof WorkforcePlacementSchema>;
```

**Step 3: Create `types/ip-disclosure.ts`**

```typescript
import { z } from 'zod';

export const BayhDoleStatusEnum = z.enum(['pending', 'elected', 'waived', 'government-use']);
export const LicensingStatusEnum = z.enum(['unlicensed', 'in-negotiation', 'licensed', 'royalty-active']);

export const OwnershipStakeSchema = z.object({
  entity: z.string(),
  percentage: z.number().min(0).max(100),
});

export const IPDisclosureSchema = z.object({
  id: z.string(),
  title: z.string(),
  projectId: z.string(),
  universityPartnerId: z.string().optional(),
  inventors: z.array(z.string()),
  disclosureDate: z.string(),
  bayhDoleStatus: BayhDoleStatusEnum,
  patentFamilyId: z.string().optional(),
  filingDate: z.string().optional(),
  ownershipStakes: z.array(OwnershipStakeSchema),
  licensingStatus: LicensingStatusEnum,
  commercializationStage: z.string().optional(),
  notes: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type BayhDoleStatus = z.infer<typeof BayhDoleStatusEnum>;
export type LicensingStatus = z.infer<typeof LicensingStatusEnum>;
export type OwnershipStake = z.infer<typeof OwnershipStakeSchema>;
export type IPDisclosure = z.infer<typeof IPDisclosureSchema>;
```

**Step 4: Create `types/regional-asset.ts`**

```typescript
import { z } from 'zod';

export const AssetTypeEnum = z.enum([
  'company', 'university-lab', 'testing-facility', 'shared-equipment',
  'workforce-program', 'infrastructure', 'incubator',
]);

export const RegionalAssetSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: AssetTypeEnum,
  organization: z.string(),
  partnerId: z.string().optional(),
  specializations: z.array(z.string()),
  location: z.string().optional(),
  description: z.string().optional(),
  contactInfo: z.string().optional(),
  availableToMembers: z.boolean(),
  notes: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type AssetType = z.infer<typeof AssetTypeEnum>;
export type RegionalAsset = z.infer<typeof RegionalAssetSchema>;
```

**Step 5: Create `types/governance-event.ts`**

```typescript
import { z } from 'zod';

export const GovernanceEventTypeEnum = z.enum([
  'board-meeting', 'committee-meeting', 'advisory-council',
  'review-panel', 'federal-reporting-deadline', 'grant-deadline', 'other',
]);

export const GovernanceEventSchema = z.object({
  id: z.string(),
  title: z.string(),
  type: GovernanceEventTypeEnum,
  date: z.string(),
  time: z.string().optional(),
  location: z.string().optional(),
  description: z.string().optional(),
  agendaItems: z.array(z.string()).optional(),
  attendees: z.array(z.string()).optional(),
  relatedSnapshotId: z.string().optional(),
  prepNotes: z.string().optional(),
  completed: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type GovernanceEventType = z.infer<typeof GovernanceEventTypeEnum>;
export type GovernanceEvent = z.infer<typeof GovernanceEventSchema>;
```

**Step 6: Create `types/report-template.ts`**

```typescript
import { z } from 'zod';

export const ReportAudienceEnum = z.enum([
  'eda-federal', 'board', 'partner', 'annual-impact',
]);

export const ReportSectionSchema = z.object({
  id: z.string(),
  title: z.string(),
  type: z.enum(['auto-data', 'narrative', 'chart', 'table']),
  dataSource: z.string().optional(),
  content: z.string().optional(),
  order: z.number(),
});

export const GeneratedReportSchema = z.object({
  id: z.string(),
  templateAudience: ReportAudienceEnum,
  title: z.string(),
  generatedAt: z.string(),
  generatedBy: z.string(),
  sections: z.array(ReportSectionSchema),
  snapshotData: z.record(z.unknown()).optional(),
  createdAt: z.string(),
});

export type ReportAudience = z.infer<typeof ReportAudienceEnum>;
export type ReportSection = z.infer<typeof ReportSectionSchema>;
export type GeneratedReport = z.infer<typeof GeneratedReportSchema>;
```

**Step 7: Update `types/index.ts`** to re-export all new types.

**Verify:** `npx tsc --noEmit`

---

## Task 2: Expand Repository & Store

**Files:**
- Modify: `repo/types.ts` (add 5 new collections)
- Modify: `repo/local-storage.ts` (implement new collections)
- Create: `store/revenue-slice.ts`
- Create: `store/workforce-slice.ts`
- Create: `store/ip-slice.ts`
- Create: `store/asset-map-slice.ts`
- Create: `store/governance-slice.ts`
- Modify: `store/index.ts` (compose new slices)
- Modify: `components/providers/StoreProvider.tsx` (hydrate new collections)

**Context:** 5 new repo collections: `membershipRecords`, `revenueEntries`, `workforcePlacements`, `ipDisclosures`, `regionalAssets`. Governance events and generated reports store inside `portfolioConfig` (small datasets, no separate collection needed). Each new entity gets a store slice following the existing pattern.

**Step 1: Add repo collections** — same CRUD pattern as Phase 3 entities. New localStorage keys: `pic-ios-memberships`, `pic-ios-revenue`, `pic-ios-workforce`, `pic-ios-ip-disclosures`, `pic-ios-regional-assets`.

**Step 2: Create store slices** — each follows the established pattern: `StateCreator<AppStore, [], [], SliceType>`, try/catch + sonner toasts, Immer for array mutations, `getRepo()` access.

Revenue slice special methods:
- `federalDependencyRatio()` — federal grant revenue / total revenue
- `membershipsByStatus()` — count by status for churn alerts
- `upcomingRenewals(days: number)` — memberships renewing within N days

Workforce slice special methods:
- `placementsByUniversity()` — count by universityPartnerId
- `placementsByType()` — count by PlacementType
- `activeCount()` — placements without endDate or outcome

IP slice special methods:
- `disclosuresForProject(projectId)` — filter by project
- `bayhDoleCompliance()` — count by status for compliance dashboard

**Step 3: Compose into `store/index.ts`** and update StoreProvider hydration.

**Verify:** `npx tsc --noEmit && npm run build`

---

## Task 3: Membership & Revenue Tracker (ADR-024)

**Files:**
- Create: `app/revenue/page.tsx` (new route)
- Create: `components/revenue/revenue-dashboard.tsx`
- Create: `components/revenue/membership-table.tsx`
- Create: `components/revenue/membership-form.tsx`
- Create: `components/revenue/revenue-ledger.tsx`
- Create: `components/revenue/revenue-form.tsx`
- Create: `components/revenue/sustainability-gauge.tsx`
- Modify: `components/shared/Sidebar.tsx` (add Revenue nav item)

**Context:** This makes the 2031 sustainability gap visible. The sustainability gauge shows federal dependency ratio trending over time — the single most important metric for PIC's long-term viability.

**Step 1: Create `components/revenue/sustainability-gauge.tsx`** — visual gauge showing:
- Federal dependency ratio (federal grants / total revenue as %)
- Target trajectory (needs to reach <50% by 2031)
- Color: red >80%, amber 50-80%, green <50%

**Step 2: Create `components/revenue/membership-table.tsx`** — table of all MembershipRecords: partner name (from partnerId lookup), tier badge, annual fee, renewal date, status badge. Highlight: pending-renewal in amber, lapsed in red. Sortable.

**Step 3: Create `components/revenue/membership-form.tsx`** — Dialog for adding/editing memberships. Partner dropdown (from ecosystem), tier, annual fee, start date, renewal date, status.

**Step 4: Create `components/revenue/revenue-ledger.tsx`** — table of all RevenueEntries: date, source badge, amount, partner (if applicable), funding source (if applicable), description. Filterable by source type.

**Step 5: Create `components/revenue/revenue-form.tsx`** — Dialog for adding revenue entries.

**Step 6: Create `components/revenue/revenue-dashboard.tsx`** — stats row: total revenue (YTD), membership revenue, grant revenue, fee-for-service. Revenue by source pie chart (Recharts). Upcoming renewals alert list.

**Step 7: Wire page and nav** — `/revenue` route with sustainability gauge at top, then tabs for Dashboard, Memberships, Revenue Ledger. Add to sidebar Primary nav group.

**Verify:** Add membership records for cornerstone partners → sustainability gauge shows dependency ratio → add non-grant revenue → ratio improves.

---

## Task 4: Workforce Pipeline Tracker (ADR-028)

**Files:**
- Create: `app/workforce/page.tsx` (new route)
- Create: `components/workforce/workforce-dashboard.tsx`
- Create: `components/workforce/placement-table.tsx`
- Create: `components/workforce/placement-form.tsx`
- Create: `components/workforce/university-breakdown.tsx`
- Modify: `components/shared/Sidebar.tsx` (add Workforce nav item)
- Modify: `components/risk/kpi-tracker.tsx` (wire workforce data to jobs/training KPIs)

**Context:** Workforce development is PIC's core federal mandate (2,400 jobs target). This tracker makes placements visible and feeds real data into the KPI tracker.

**Step 1: Create `components/workforce/workforce-dashboard.tsx`** — stats: total placements, active placements, by type (pie chart), by university (bar chart), outcomes (hired/completed/etc.), quarterly trend.

**Step 2: Create `components/workforce/placement-table.tsx`** — sortable table: name, type badge, project, hosting partner, university, start/end dates, outcome badge. Filterable by type, university, outcome.

**Step 3: Create `components/workforce/placement-form.tsx`** — Dialog: name, type, project (dropdown), partner (dropdown), university partner (dropdown), start date, end date, outcome, notes.

**Step 4: Create `components/workforce/university-breakdown.tsx`** — per-university card showing placement count, outcomes, active count. Useful for partner conversations.

**Step 5: Wire page and nav** — `/workforce` route. Add to sidebar Reference nav group.

**Step 6: Wire KPI tracker** — update `components/risk/kpi-tracker.tsx` to derive workforce KPI values (jobs created, workers trained) from workforce store in addition to impact entries.

**Verify:** Add placements → KPI tracker shows real workforce progress → university breakdown shows distribution.

---

## Task 5: Partner Value Dashboard (ADR-027)

**Files:**
- Create: `components/partners/partner-detail-drawer.tsx`
- Create: `components/partners/partner-value-summary.tsx`
- Create: `components/partners/partner-projects.tsx`
- Create: `components/partners/partner-impact.tsx`
- Create: `components/partners/partner-workforce.tsx`
- Modify: `components/partners/partner-card.tsx` (click opens detail drawer)

**Context:** The partner value dashboard is the #1 retention tool for PIC's post-2031 sustainability. When a partner can see "$2.4M in funding leveraged, 12 students placed, 3 projects at commercialization stage" they're far more likely to renew their membership.

**Step 1: Create `components/partners/partner-detail-drawer.tsx`** — Sheet (same pattern as project detail) showing partner-specific data across tabs or sections:
- **Summary**: name, type, website, relationship status, health indicator
- **Projects**: list of projects where `partnerName` matches or `partnerId` in ecosystem references
- **Funding Leveraged**: sum of funding amounts on projects featuring this partner
- **Workforce**: placements where `partnerId` or `universityPartnerId` matches
- **Impact**: impact entries on projects associated with this partner
- **Membership**: membership record (if exists), revenue entries linked to this partner
- **Engagement**: relationship timeline from ADR-021

**Step 2: Create `components/partners/partner-value-summary.tsx`** — compact card showing the headline metrics: projects supported, funding leveraged, placements hosted, impact entries, membership status.

**Step 3: Wire** — clicking a partner card on the Partners page opens the detail drawer.

**Verify:** Click a partner with associated projects → see funding leveraged, placements, impact. Export-ready summary visible.

---

## Task 6: IP Disclosure & Patent Registry (ADR-034)

**Files:**
- Create: `app/ip/page.tsx` (new route)
- Create: `components/ip/ip-registry.tsx`
- Create: `components/ip/ip-form.tsx`
- Create: `components/ip/ip-stats.tsx`
- Create: `components/ip/bayh-dole-dashboard.tsx`
- Modify: `components/project-detail/overview-tab.tsx` (add IP section)
- Modify: `components/shared/Sidebar.tsx` (add IP nav item)

**Context:** Bayh-Dole Act compliance is legally required for any IP arising from federally-funded research. PIC must track disclosures, election status, and ownership stakes.

**Step 1: Create `components/ip/ip-stats.tsx`** — stats: total disclosures, by Bayh-Dole status (pie chart), by licensing status, patents filed.

**Step 2: Create `components/ip/bayh-dole-dashboard.tsx`** — compliance view: disclosures grouped by status (pending/elected/waived/government-use). Pending items highlighted as action items. Timeline alerts for election deadlines.

**Step 3: Create `components/ip/ip-registry.tsx`** — table: title, project, university partner, inventors, disclosure date, Bayh-Dole status, licensing status, ownership breakdown. Sortable, filterable.

**Step 4: Create `components/ip/ip-form.tsx`** — Dialog for adding/editing disclosures: title, project (dropdown), university partner (dropdown), inventors (tag input), disclosure date, Bayh-Dole status, patent family ID, filing date, ownership stakes (dynamic list: entity + percentage), licensing status, notes.

**Step 5: Add per-project IP section** — in project detail Overview tab, show IP disclosures for this project with disclosure count badge.

**Step 6: Wire page and nav** — `/ip` route. Add to sidebar Reference nav group.

**Verify:** Add IP disclosure for a project → appears in registry and project detail → Bayh-Dole dashboard shows compliance status.

---

## Task 7: Regional Asset Map (ADR-035)

**Files:**
- Create: `app/assets/page.tsx` (new route)
- Create: `components/assets/asset-directory.tsx`
- Create: `components/assets/asset-form.tsx`
- Create: `components/assets/asset-stats.tsx`
- Modify: `components/shared/Sidebar.tsx` (add Assets nav item)

**Context:** Queryable inventory of NE Ohio polymer ecosystem capabilities. Companies, labs, equipment, workforce programs. Helps identify capability gaps and connect partners.

**Step 1: Create `components/assets/asset-stats.tsx`** — stats: total assets, by type (bar chart), member-available count, linked to partners count.

**Step 2: Create `components/assets/asset-directory.tsx`** — filterable/searchable grid of asset cards grouped by type. Each card: name, organization, type badge, specializations as tags, location, availability badge (member/public). Search across name, organization, specializations.

**Step 3: Create `components/assets/asset-form.tsx`** — Dialog: name, type, organization, partner (dropdown, optional), specializations (tag input), location, description, contact info, available to members (toggle).

**Step 4: Wire page and nav** — `/assets` route. Add to sidebar Reference nav group.

**Verify:** Add regional assets → searchable by specialization → filter by type shows correct grouping.

---

## Task 8: Governance Calendar + Meeting Prep (ADR-026)

**Files:**
- Modify: `app/governance/page.tsx`
- Create: `components/governance/governance-calendar.tsx`
- Create: `components/governance/event-form.tsx`
- Create: `components/governance/meeting-prep.tsx`
- Create: `components/governance/upcoming-events.tsx`

**Context:** The governance page currently shows static leadership/advisory info. Add a dynamic calendar of governance events with auto-generated meeting prep that shows what changed since the last meeting.

**Step 1: Create `components/governance/governance-calendar.tsx`** — monthly calendar grid showing events as colored dots by type. Click a day to see events. Click an event to view/edit details. Simple CSS grid calendar (no external dependency).

**Step 2: Create `components/governance/event-form.tsx`** — Dialog: title, type (dropdown), date, time, location, description, agenda items (text list), attendees. Links to a quarterly snapshot for prep baseline.

**Step 3: Create `components/governance/upcoming-events.tsx`** — list of events in the next 30 days with countdown badges. Highlight overdue/today items.

**Step 4: Create `components/governance/meeting-prep.tsx`** — auto-generated prep view for a selected event. Takes the `relatedSnapshotId` (last meeting's snapshot) and compares to current state:
- Portfolio delta: projects advanced/added/closed since last meeting
- Risk changes: new risks, resolved risks, escalated risks
- Funding updates: pipeline changes, new awards, applications submitted
- KPI progress: delta on performance targets
- Action items: gate decisions pending, memberships expiring, deadlines approaching

This reuses the snapshot comparison logic from Phase 3 Task 10.

**Step 5: Integrate into governance page** — restructure the page with tabs: Overview (existing leadership/advisory), Calendar, Upcoming Events.

**Verify:** Add a board meeting event → link to previous snapshot → meeting prep shows portfolio delta → upcoming events shows countdown.

---

## Task 9: Report Automation Engine (ADR-025)

**Files:**
- Create: `app/reports/page.tsx` (new route)
- Create: `components/reports/report-builder.tsx`
- Create: `components/reports/report-preview.tsx`
- Create: `components/reports/template-selector.tsx`
- Create: `components/reports/report-section-renderer.tsx`
- Create: `lib/report-templates.ts`
- Create: `lib/report-data-assembler.ts`
- Modify: `components/shared/Sidebar.tsx` (add Reports nav item)

**Context:** This is the capstone feature — it turns all the data tracked in Phases 1-4 into audience-appropriate reports. 4 templates, each auto-populated from live data with narrative sections for director commentary.

**Step 1: Create `lib/report-templates.ts`** — define the 4 report templates as configuration objects:

```typescript
export const REPORT_TEMPLATES = [
  {
    audience: 'eda-federal' as const,
    title: 'EDA Quarterly Progress Report',
    description: 'Federal compliance: KPIs vs. targets, funding utilization, milestones, jobs/training',
    sections: [
      { id: 'kpi-progress', title: 'Performance Metrics vs. Targets', type: 'auto-data', dataSource: 'impact-kpi' },
      { id: 'funding-util', title: 'Funding Utilization', type: 'auto-data', dataSource: 'funding-sources' },
      { id: 'project-milestones', title: 'Project Milestones', type: 'auto-data', dataSource: 'projects-milestones' },
      { id: 'workforce', title: 'Workforce Development', type: 'auto-data', dataSource: 'workforce-summary' },
      { id: 'cost-share', title: 'Cost-Share Status', type: 'auto-data', dataSource: 'cost-share-ratios' },
      { id: 'narrative', title: 'Director Commentary', type: 'narrative', content: '' },
    ],
  },
  // ... Board, Partner, Annual Impact templates
];
```

**Step 2: Create `lib/report-data-assembler.ts`** — function that takes a `dataSource` identifier and the current store state, returns rendered data (tables, metrics, summaries). Each data source maps to a store selector.

**Step 3: Create `components/reports/template-selector.tsx`** — grid of 4 template cards showing title, description, section count. Click to start generating.

**Step 4: Create `components/reports/report-section-renderer.tsx`** — renders a section based on its `type`: auto-data (table/metrics from assembler), narrative (textarea for director input), chart (Recharts component), table (data table).

**Step 5: Create `components/reports/report-builder.tsx`** — the main builder view: selected template info, list of sections (reorderable), each section showing auto-populated data or editable narrative. "Generate Report" button assembles the final document.

**Step 6: Create `components/reports/report-preview.tsx`** — full-width printable preview. Uses `@media print` CSS for clean print output. "Print/Export" button triggers `window.print()`. Snapshot data recorded for audit trail.

**Step 7: Wire page and nav** — `/reports` route. Add to sidebar Primary nav group (between Governance and Partners).

**Verify:** Select EDA template → sections auto-populate with live KPI/funding/workforce data → add director narrative → preview renders cleanly → print/export works.

---

## Task 10: Verification & Polish

**Step 1: Full build verification**
```bash
npx tsc --noEmit
npm run build
npm run dev
```

**Step 2: Smoke test**
- [ ] Revenue page: add membership, add revenue entry, sustainability gauge shows ratio
- [ ] Upcoming renewals alert works
- [ ] Workforce page: add placement, university breakdown accurate
- [ ] KPI tracker shows workforce data
- [ ] Partner detail drawer: click partner → see projects, funding, placements, impact
- [ ] IP registry: add disclosure, Bayh-Dole dashboard shows compliance
- [ ] Per-project IP section in project detail
- [ ] Regional assets: add asset, search by specialization, filter by type
- [ ] Governance calendar: add event, view on calendar grid
- [ ] Meeting prep: shows portfolio delta from snapshot
- [ ] Upcoming events with countdown
- [ ] Reports: select template → auto-populate → add narrative → preview → print
- [ ] All 4 report templates produce meaningful output
- [ ] All new routes in sidebar
- [ ] Dark mode on all new views
- [ ] Build passes clean

**Step 3: Update docs**
- Update Phase 4 status in this file
- Update `docs/architecture/feature-roadmap.md` — all committed ADRs now implemented
- Update `CLAUDE.md` with any new patterns

---

## After Phase 4

Phase 4 completes **all 14 committed ADRs** (020-035). The platform is feature-complete for its initial scope.

Phase 5 candidates (all deferred features from the roadmap):
- **External Ideas Portal** (ADR-029) — public-facing submission form
- **AI Features** — Portfolio Health Digest, Gate Review Brief Generator, Smart Ideas Triage, Comparable Project Intelligence
- **Portfolio Rebalancing Advisor** — composition analysis vs. targets
- **Funding-Project Match Scoring** — AI-powered grant-project fit
- **Licensing Pipeline Kanban** — stage-gate for licensing deals
- **Turso Migration** — swap localStorage for SQLite edge DB
- **Calendar Sync** — Outlook/Google CalDAV integration for governance events
