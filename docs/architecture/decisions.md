# Architecture Decision Log — PIC InnovationOS

Append-only. Newest decisions at top.

---

## ADR-035: Regional Asset Map (2026-03-15)

**Context:** PIC's value proposition includes connecting companies with the NE Ohio polymer ecosystem — labs, testing facilities, shared equipment, workforce programs, specialized companies. This knowledge currently lives in the Director's head and scattered Chamber documents. Site selectors and prospective companies have no self-service way to understand what the region offers. Porter's cluster framework identifies "factor conditions" mapping as foundational to cluster competitiveness.

**Decision:** Build a queryable inventory of regional polymer ecosystem assets.

**Entity:**
```typescript
interface RegionalAsset {
  id: string;
  name: string;
  type: 'company' | 'university-lab' | 'testing-facility' | 'shared-equipment' | 'workforce-program' | 'infrastructure' | 'incubator';
  organization: string;              // who owns/operates it
  partnerId?: string;                // link to Partner if applicable
  specializations: string[];         // e.g., ['polymer synthesis', 'rubber compounding', 'additive manufacturing']
  location?: string;                 // city/address
  description?: string;
  contactInfo?: string;
  availableToMembers: boolean;       // accessible to PIC members?
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

**Views:**
- Filterable directory view: by type, specialization, location
- Gap analysis: which specializations have no regional asset? (e.g., "no local compounder for biopolymers")
- Dashboard widget: total assets by type, new assets added this quarter

**Rationale:** EDA Build Back Better explicitly evaluates cluster strength by regional asset density. This makes the ecosystem's factor conditions visible, queryable, and reportable. Enables site selection support ("what's nearby?") and gap identification for strategic recruitment.

**Phase:** 4. **Complexity:** Medium.

---

## ADR-034: IP Disclosure & Patent Registry (2026-03-15)

**Context:** PIC funds R&D across three universities (UA, KSU, CWRU) and multiple industry partners. Under the Bayh-Dole Act, consortium members must notify the federal government of inventions arising from federally-funded research within 2 months of disclosure. Currently, IP outputs are invisible in InnovationOS — there is no entity for tracking disclosures, patents, or ownership stakes. This creates compliance risk and makes it impossible to report commercialization pipeline health.

**Decision:** Create an `IPDisclosure` entity tracking invention disclosures and patent activity.

**Entity:**
```typescript
interface IPDisclosure {
  id: string;
  title: string;
  projectId: string;                    // originating project
  universityPartnerId?: string;         // TTO that processes this (UA, KSU, CWRU)
  inventors: string[];                  // names
  disclosureDate: string;
  bayhDoleStatus: 'pending' | 'elected' | 'waived' | 'government-use';
  patentFamilyId?: string;             // if patent filed
  filingDate?: string;
  ownershipStakes: {                   // who owns what %
    entity: string;                    // PIC, partner name, university name
    percentage: number;
  }[];
  licensingStatus: 'unlicensed' | 'in-negotiation' | 'licensed' | 'royalty-active';
  commercializationStage?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

**Key metrics (AUTM benchmarks):**
- Disclosure-to-filing conversion rate
- Disclosures per $M of research funding
- Licensing deal count and royalty revenue

**Rationale:** Bayh-Dole compliance is legally required for federally-funded research. Beyond compliance, IP output is the highest-visibility indicator of innovation cluster productivity and directly feeds EDA impact narratives.

**Phase:** 3. **Complexity:** Medium.

---

## ADR-033: Pre-Competitive Research Boundary Map (2026-03-15)

**Context:** PIC's consortium includes direct competitors (Goodyear and Bridgestone, for example). The #1 failure mode in industry consortia — documented in SEMATECH post-mortems and CRADA governance literature — is IP disputes caused by unclear boundaries between pre-competitive (shareable, consortium-funded) and proprietary (member-retained) research. PIC currently has no platform support for documenting these boundaries.

**Decision:** Add a `preCompetitiveBoundary` field to each Project defining what is shared vs. proprietary.

**Schema addition to Project:**
```typescript
interface PreCompetitiveBoundary {
  scope: string;                        // what research/data is consortium-shared
  exclusions: string;                   // what is explicitly proprietary/partner-retained
  dataAccessPolicy: string;             // who can see results, under what terms
  publicationPolicy?: string;           // can results be published? Hold period?
  approvedBy?: string;                  // who signed off on the boundary
  approvedDate?: string;
}
// Added to Project: preCompetitiveBoundary?: PreCompetitiveBoundary;
```

**Usage:**
- Required field when onboarding a new project with 2+ partner companies
- Referenced during gate reviews (part of the review checklist)
- Visible on project detail drawer → Overview tab
- Surfaced as a warning if missing on any multi-partner project

**Rationale:** Prevents the single most common consortium failure mode. Low complexity (it's essentially a structured text field), but high governance value. Makes IP boundary discussions explicit and documented rather than assumed and disputed.

**Phase:** 3. **Complexity:** Low.

---

## ADR-032: Cost-Share & Co-Investment Ledger (2026-03-15)

**Context:** Federal EDA funding requires demonstrable cost-share (typically 1:1 match). PIC's private partners (Goodyear, Bridgestone, FirstEnergy) contribute cash, in-kind time, facilities, and equipment. Under 2 CFR 200.306, cost-share must be verifiable, allowable, and not double-counted. Single Audit findings most commonly originate from inadequate match documentation. Currently this data is scattered across project notes and spreadsheets.

**Decision:** Create a `CostShareEntry` entity for audit-defensible tracking of all non-federal contributions.

**Entity:**
```typescript
interface CostShareEntry {
  id: string;
  projectId: string;
  fundingSourceId: string;               // which federal award this matches against
  partnerId: string;                     // who contributed
  type: 'cash' | 'in-kind-labor' | 'in-kind-equipment' | 'in-kind-facilities' | 'third-party';
  amount: number;                        // dollar value
  valuationMethod?: string;              // how in-kind was valued (required by 2 CFR 200.306)
  date: string;
  evidenceReference?: string;            // supporting documentation (invoice #, timesheet, etc.)
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

**Dashboard widgets:**
- Running match ratio: current cost-share % vs. required % per award
- Projected shortfall alert: if trajectory misses period-end target
- Leverage ratio: total non-federal $ per federal $ (Manufacturing USA benchmark)
- By-partner breakdown: which partners are contributing most

**Rationale:** 2 CFR 200.306 compliance is non-negotiable for an $85M federal award. Aggregating cost-share data also makes the sustainability case quantitative — demonstrating private sector leverage to future funders and the board.

**Phase:** 2. **Complexity:** Medium.

---

## ADR-031: Pivot/Kill Decision Log (2026-03-15)

**Context:** Stage-gate's hardest discipline is killing projects. ADR-018 added project off-ramps (status: paused/pivoted/closed with closure reports), but there is no structured record of the *decision process* — what metrics drove the call, what alternatives were considered, whether the decision was unanimous. Eric Ries' innovation accounting framework treats pivot/persevere decisions as first-class data, not meeting notes. Without a decision log, institutional knowledge about why projects died (or were revived) evaporates.

**Decision:** Capture a structured `GateDecision` record at each gate review.

**Entity:**
```typescript
interface GateDecision {
  id: string;
  projectId: string;
  gateId: string;                        // which stage gate
  date: string;
  decision: 'advance' | 'hold' | 'pivot' | 'kill';
  rationale: string;                     // why this decision
  keyMetrics?: string;                   // what data points drove the call
  conditions?: string;                   // conditions for advancement (if any)
  dissentingNotes?: string;              // Phase 3+: multi-user dissenting views
  decidedBy: string;
  prismEvaluationId?: string;            // if PRISM was run for this review
}
```

**Portfolio-level analytics:**
- Kill rate by stage (healthy portfolios kill 30-50% of projects before commercialization)
- Average stage-at-kill (are projects killed early or too late?)
- Pivot outcome tracking (did pivoted projects succeed?)
- Decision velocity (days between gate review trigger and decision)

**Rationale:** Demonstrates rigorous stewardship of federal funds to EDA auditors. Builds institutional memory for future Directors. Makes the innovation process measurable and improvable over time.

**Phase:** 2. **Complexity:** Low-Medium.

---

## ADR-030: TRL Progress Tracker (2026-03-15)

**Context:** DOE, NSF, EDA, and DOD all use Technology Readiness Levels (TRL 1-9) as a standardized vocabulary for technology maturity. PIC's projects span TRL 1 (basic research at universities) through TRL 9 (commercial deployment). The platform currently has no standardized maturity vocabulary — stage-gate stages are process stages, not technology maturity indicators. These are complementary: a project at "Development" stage could be TRL 3 (proof of concept) or TRL 6 (pilot).

**Decision:** Add TRL tracking to each Project with an evidence-based advancement log.

**Schema addition to Project:**
```typescript
interface TRLEntry {
  level: number;                         // 1-9
  date: string;                          // when this TRL was achieved
  evidence: string;                      // what demonstrated this level (demo, test, publication)
  assessedBy?: string;
}
// Added to Project: trlHistory: TRLEntry[]; currentTRL: number;
```

**TRL Scale (NASA/DOE standard):**
1. Basic principles observed
2. Technology concept formulated
3. Proof of concept (lab)
4. Component validation (lab)
5. Component validation (relevant environment)
6. System demonstration (relevant environment)
7. System prototype (operational environment)
8. System complete and qualified
9. System proven in operational environment

**Views:**
- TRL badge on project cards (alongside stage and priority)
- Portfolio TRL distribution heatmap on Dashboard
- TRL advancement timeline per project
- Correlation view: TRL vs. PRISM score vs. ECV

**Rationale:** Low complexity (integer field + evidence log), universally understood by federal funders, and gives PIC a defensible, federally-legible maturity signal. Complements stage-gate (process) with technology readiness (capability) — the two axes every innovation portfolio needs.

**Phase:** 2. **Complexity:** Low.

---

## ADR-029: External Ideas Portal (2026-03-15)

**Context:** ADR-006 defined the Ideas pipeline with internal + external submission sources and attribution, but deferred the external submission mechanism. Currently, only authenticated users can submit ideas. Idea volume and diversity are leading indicators of ecosystem engagement — if only the Director submits ideas, the network isn't functioning as an open innovation system.

**Decision:** Build a public-facing idea submission form (separate route, no login required) that routes into the existing Ideas pipeline.

**Design:**
- Public route: `/ideas/submit` — accessible without Better Auth session (public route, no login required)
- Fields: title, description, submitter name, organization, email, sector alignment (optional)
- Maps to `Idea` entity with `source: 'partner' | 'community'` and `nominatedBy` populated from form
- Submitted ideas appear in the Ideas pipeline with status `submitted` for Director triage
- Optional: CAPTCHA or rate limiting to prevent spam
- Optional: confirmation email to submitter when idea status changes

**Scope boundary:** This is an intake form, not a community portal. No accounts, no status tracking for submitters, no comments. The Director manages all ideas internally.

**Rationale:** Low complexity, high ecosystem signal. Partners and students can contribute without needing app access. Directly extends ADR-006's attribution model.

**Phase:** 5 (alongside BYOK AI features). **Complexity:** Low.

---

## ADR-028: Workforce Pipeline Tracker (2026-03-15)

**Context:** Workforce development is a core PIC mandate explicitly tied to federal funding targets (2,400 jobs, workforce training placements). Currently the platform has zero entities for tracking students, workers, interns, or co-ops. The Director cannot demonstrate workforce impact or identify which university partners deliver the most talent.

**Decision:** Create a `WorkforcePlacement` entity tracking people placed into PIC ecosystem opportunities.

**Entity:**
```typescript
interface WorkforcePlacement {
  id: string;
  name: string;                          // person placed
  type: 'intern' | 'co-op' | 'full-time' | 'apprentice' | 'training';
  projectId?: string;                    // linked project (optional)
  partnerId?: string;                    // hosting organization
  universityPartnerId?: string;          // source institution (UA, KSU, CWRU)
  startDate: string;
  endDate?: string;
  outcome?: 'hired' | 'continued-research' | 'patent-contribution' | 'completed' | 'withdrew';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

**Store:** Add to `portfolioSlice` (portfolio-level data, not per-project). Or new `workforceSlice` if the entity count justifies it.

**Views:**
- Workforce tab on Dashboard: total placements by type, by university partner, by quarter
- Roll-up into federal KPI tracking (feeds Impact Ledger, ADR-022)
- Per-partner placement count visible on Partner Value Dashboard (ADR-027)

**Rationale:** You can't report on what you don't track. Workforce impact is a core federal metric and a key value proposition for university partners. Without structured data, PIC's annual workforce narrative is assembled from email chains and memory.

**Phase:** 3-4. **Complexity:** Medium.

---

## ADR-027: Partner Value Dashboard (2026-03-15)

**Context:** Partners currently see a logo grid and project list. They have no self-service way to understand their ROI from PIC participation. Partners disengage when they can't see their return — this is PIC's biggest retention risk as it transitions to membership-funded sustainability.

**Decision:** Add a per-partner detail view showing each partner's contribution and value received across the portfolio. Exportable as a partner-facing report.

**View contents:**
- Projects supported (count + list with stage/status)
- Funding leveraged through partnership (grants featuring this partner)
- Workforce placements hosted (from ADR-028)
- PRISM scores on projects they sponsor
- Engagement timeline (from ADR-021 relationship tracking)
- Impact metrics attributed to their projects (from ADR-022 Impact Ledger)

**Export:** PDF/print-friendly format for use in renewal conversations and membership pitches.

**Navigation:** Accessed from Partners view → click partner card → detail view (similar to project detail drawer pattern).

**Rationale:** Post-2031 sustainability requires converting ecosystem relationships into paying memberships. A partner who can see "$2.4M in funding leveraged, 12 students placed, 3 projects at commercialization stage" is far more likely to renew at $25-100K/year than one who sees a logo grid. This turns the platform into a retention tool, not just an ops tool.

**Phase:** 3-4. **Complexity:** Low-Medium (aggregation view over existing data).

---

## ADR-026: Governance Calendar + Meeting Prep (2026-03-15)

**Context:** The Innovation Director pre-prepares 8-12 meetings per quarter (Board, Executive Committee, Advisory Council, Technical Review panels). Meeting prep is currently scattered across email, spreadsheets, and memory. Each meeting requires assembling a current-state snapshot, identifying changes since last meeting, and preparing decision-ready materials.

**Decision:** Embedded governance calendar with auto-generated meeting prep documents.

**Calendar features:**
- Track all governance events: Board meetings, Committee meetings, Advisory Council, Review panels, federal reporting deadlines, grant deadlines (from ADR-020)
- Optional sync with Outlook/Google Calendar via CalDAV or API
- Deadline alerts: 14/7/1 day reminders for governance events and grant deadlines

**Meeting prep auto-generation:**
- Snapshot diff: "Since last Board meeting (Jan 15): 2 projects advanced, 1 new risk flagged, $1.2M in grants submitted, partner health changed for X"
- Pre-read document: agenda template + auto-populated sections (portfolio summary, KPI delta, risk changes, funding updates, partner health)
- Decision items: flagged items requiring Board/Committee action (gate approvals pending, risks above threshold, budget overruns)

**Data source:** Quarterly snapshots (ADR-023) provide the "last meeting" baseline. Current portfolio state provides the "now" comparison.

**Phase:** 4. **Complexity:** Medium.

---

## ADR-025: Report Automation Engine (2026-03-15)

**Context:** The Innovation Director spends 15-20 hours per quarter manually assembling reports for different audiences: EDA federal compliance reports, Board dashboard packets, partner updates, and annual impact summaries. Each report draws from the same underlying data but requires different framing, detail level, and format. Manual assembly is error-prone and creates audit risk when report numbers don't match live data.

**Decision:** Templated, auto-populated report generation for 4+ audience types. Extends the existing Build-Your-Own Report Export (ADR-008).

**Report templates:**
1. **EDA Quarterly Progress Report** — federal compliance: KPIs vs. targets, funding utilization, project milestones, jobs/training metrics (from ADR-022 Impact Ledger)
2. **Board Dashboard Packet** — portfolio health summary, risk highlights, funding pipeline status, partner ecosystem health, quarterly snapshot comparison (from ADR-023)
3. **Partner Update** — per-partner or all-partners view: project progress, funding news, upcoming milestones, engagement summary
4. **Annual Impact Summary** — year-over-year trends, cumulative impact metrics, sustainability trajectory

**How it works:**
- Each template defines sections with data field mappings
- Auto-populates from live portfolio data (projects, KPIs, risks, partners, funding)
- Director adds qualitative commentary in designated "narrative" sections
- Export to PDF, Word, or presentation-ready format
- Audit trail: each generated report snapshots the data it used (traceability for federal auditors)

**Relationship to ADR-008:** ADR-008 defined a flexible report builder where users pick sections. This ADR adds *pre-built templates* as starting points that can still be customized. They coexist — templates are saved report configurations.

**Phase:** 3. **Complexity:** Medium.

---

## ADR-024: Membership & Revenue Tracker (2026-03-15)

**Context:** PIC's federal funding (~$85M EDA Build Back Better) sunsets ~2031. Post-federal sustainability depends on three revenue streams: corporate membership fees, fee-for-service offerings, and diversified grants. Leadership cannot manage a financial transition they cannot see. "We need to diversify revenue" is currently a vague concern, not a tracked metric.

**Decision:** Add revenue tracking entities to make the sustainability gap visible and actionable.

**Entities:**
```typescript
interface MembershipRecord {
  id: string;
  partnerId: string;              // references Partner
  tier: 'cornerstone' | 'investing' | 'associate' | 'community';
  annualFee: number;
  startDate: string;
  renewalDate: string;
  status: 'active' | 'pending-renewal' | 'lapsed' | 'prospect';
  notes?: string;
}

interface RevenueEntry {
  id: string;
  source: 'membership' | 'fee-for-service' | 'grant' | 'sponsorship' | 'other';
  amount: number;
  date: string;                   // quarter or month
  partnerId?: string;             // if partner-linked
  fundingSourceId?: string;       // if grant-linked
  description?: string;
}
```

**Dashboard widget:** Revenue vs. federal subsidy dependency ratio by quarter, projected through 2031. Shows the "sustainability gap" — how much earned revenue must grow to replace declining federal funding.

**Churn alerts:** Flag partners with `renewalDate` within 60 days whose engagement health (ADR-019) is yellow/red.

**Phase:** 3. **Complexity:** Medium.

---

## ADR-023: Quarterly Portfolio Snapshots — Automated Capture (2026-03-15)

**Context:** `PortfolioConfig.quarterlySnapshots` already exists in the data model with seed data for Q3 2025, Q4 2025, Q1 2026. However, there is no mechanism to auto-capture snapshots or generate QoQ comparison reports. The Director manually assembles quarter-over-quarter analysis for board meetings and federal reports.

**Decision:** Automate quarterly snapshot capture and provide a comparison view.

**Snapshot contents (captured automatically):**
```typescript
interface QuarterlySnapshot {
  id: string;
  quarter: string;                  // e.g., "2026-Q1"
  capturedAt: string;               // ISO timestamp
  projectCounts: Record<string, number>;  // by stage
  projectsByStatus: Record<ProjectStatus, number>;
  sectorDistribution: Record<string, number>;
  totalFunding: number;
  fundingBySource: Record<string, number>;
  kpiProgress: Record<string, number>;  // metric name → current value
  riskSummary: { high: number; medium: number; low: number };
  partnerHealth: { green: number; yellow: number; red: number };
  ideasCount: { submitted: number; promoted: number; declined: number };
  pipelineValue: number;            // total FundingOpportunity amount in active stages
}
```

**Trigger:** Manual "Capture Snapshot" button on Dashboard (Phase 2). Auto-capture on quarter boundaries (Phase 4, requires backend/cron).

**Comparison view:** QoQ change report: "Projects promoted: +3. New risks: +2. Funding submitted: +$1.2M. Partner health: 2 degraded."

**Phase:** 2 (manual capture). **Complexity:** Low (aggregation over existing data).

---

## ADR-022: Economic Impact Ledger (2026-03-15)

**Context:** PIC's federal performance targets (2,400 jobs created, workforce training, research funding attracted, economic impact) require auditable, per-project evidence. Currently, impact data is not tracked anywhere in the platform — the Director assembles it manually from partner reports, emails, and spreadsheets for EDA quarterly submissions. This is the single largest data gap in InnovationOS.

**Decision:** Create an `ImpactEntry` entity that records measurable outcomes linked to specific projects and funding sources.

**Entity:**
```typescript
interface ImpactEntry {
  id: string;
  projectId: string;                    // which project generated this impact
  fundingSourceId?: string;             // which grant this satisfies
  category: ImpactCategory;
  value: number;                        // quantity (jobs, dollars, hours, etc.)
  unit: string;                         // 'jobs' | 'dollars' | 'training-hours' | 'patents' | 'placements'
  date: string;                         // when the impact was recorded
  evidenceNote?: string;                // supporting documentation reference
  reportedBy?: string;                  // who reported this data point
  federalTarget?: string;              // which PerformanceTargets metric this counts toward
  createdAt: string;
  updatedAt: string;
}

type ImpactCategory =
  | 'jobs-created'
  | 'jobs-retained'
  | 'workforce-trained'
  | 'research-funding-attracted'
  | 'capital-invested'
  | 'patents-filed'
  | 'companies-formed'
  | 'economic-impact';
```

**Store:** New `impactSlice` — separate from projectSlice (impact data is cross-cutting and feeds federal reports, not project management).

**Views:**
- Impact summary on Dashboard: progress bars against federal targets
- Per-project impact tab: entries attributed to this project
- Roll-up by funding source: "EDA Grant → 142 jobs, $3.2M research funding attracted"
- Federal report feed: auto-populates EDA quarterly tables (ADR-025)

**Data entry:** Director adds impact entries via project detail drawer → Impact tab, or via a dedicated Impact view. Each entry is timestamped and traceable for audit.

**Phase:** 2. **Complexity:** Medium.

---

## ADR-021: Partner Enrichment — Contacts + Relationship Status (2026-03-15)

**Context:** The `Partner` and `InvestingPartner` entities are display-only (logo grids, project ID lists). The Innovation Director needs to track key contacts at partner organizations and relationship health to coordinate ecosystem outreach and prepare for post-2031 membership/fee-for-service revenue models.

**Decision:** Extend the existing `Partner` entity with contacts and relationship metadata. Do NOT build a standalone CRM module.

**What we add:**
- `contacts: Contact[]` — key people at each partner organization (name, title, email, phone)
- `relationship: RelationshipStatus` — stage (`prospect | active | dormant | closed`), last engagement date, next action, notes
- `sector?: string` — industry sector for the organization (already on Project, useful for filtering)
- `website?: string` — organization URL

**What we explicitly do NOT build:**
- Email logging / activity history (use HubSpot Free or similar if needed Phase 3+)
- Custom fields per organization type
- Contact deduplication / segmentation / tagging
- Calendar sync / meeting scheduling
- Sales pipeline / deal forecasting

**Scope boundary policy:** If a feature doesn't directly serve portfolio planning or funding strategy, it belongs in an external tool, not InnovationOS.

**Rationale:**
- Single-user CRM has near-zero adoption unless friction is near-zero. Extending existing entities the Director already interacts with keeps friction minimal.
- Post-2031 sustainability depends on knowing who invested, who partnered, who's interested → enables membership tier asks and fee-for-service pitches.
- Full CRM is premature until multi-user (Phase 3+) creates coordination friction between 3+ team members.
- `InvestingPartner` remains unchanged — it's a display-only logo grid entry. `Partner` is the entity that tracks engagement.

**Phase:** Phase 2 (alongside Grant Pipeline). Navigation: enriches existing Partners view with expandable contact/relationship detail.

---

## ADR-020: Funding Opportunity Pipeline (2026-03-15)

**Context:** `FundingSource` tracks *awarded* grants only. The Director has zero visibility into the pipeline of opportunities being pursued — federal, state, and private grants that are being researched, written, submitted, or pending decision. PIC's federal funding sunsets ~2031; financial sustainability requires a clear view of "$X in pipeline weighted by award probability."

**Decision:** Create a new `FundingOpportunity` entity with a pipeline stage model, distinct from `FundingSource` (which represents confirmed awards).

**Pipeline stages:** `researching → shortlisted → writing → submitted → under-review → awarded → declined`

**Key fields:**
- Agency/source, amount, deadline, match requirement
- Award probability (0-100%), used for weighted pipeline forecasting
- Program officer contact (name, email, last contact date) — #1 predictor of federal grant success
- Linked projects (`projectIds: string[]`) — which portfolio projects would be featured in the application
- Application notes, requirements summary

**Relationship to FundingSource:** When a `FundingOpportunity` reaches `awarded` stage, the Director creates a corresponding `FundingSource` entry in PortfolioConfig (or a migration helper does it). They are intentionally separate entities:
- `FundingOpportunity` = forward-looking pipeline (prospective)
- `FundingSource` = backward-looking record (confirmed awards)

**Navigation:** New secondary nav item "Funding Pipeline" below existing "Funding" (which shows confirmed sources). Consider grouping both under an expandable "Funding" section in Phase 3.

**Store:** New `fundingPipelineSlice` — separate from `portfolioSlice` (which owns governance/KPIs/config, not transactional pipeline data).

**Views:**
- Kanban board by stage (like project Pipeline view)
- 2-year financial forecast: aggregate pipeline amount × probability by year
- Deadline alerts: opportunities due in 30/14/7 days shown in Health Strip and Dashboard
- Pipeline summary widget on Dashboard: total pipeline value, count by stage

**Persistence consideration:** Many-to-many relationships (opportunity ↔ project) are awkward in localStorage. For Phase 1/2, use `projectIds: string[]` on the opportunity (denormalized). For Turso migration, normalize into a junction table.

**Rationale:**
- Directly serves PIC's sustainability mandate — the board needs to see pipeline coverage against the federal drawdown schedule
- Program officer relationship tracking is the single highest-value data point for grant success
- Keeps `FundingSource` simple (confirmed awards only) while adding the prospective pipeline as a first-class workflow
- Kanban pipeline is a proven UX pattern already used in the project Pipeline view

---

## ADR-019: Partner Engagement Health Metrics (2026-03-13)

**Context:** Partners view is a static listing. No early warning signals when a partner disengages. Director needs both automated baseline and the ability to override with contextual knowledge.

**Decision:** Computed health indicator (green/yellow/red based on days since last project update) with manual Director override.

- **Auto-computed baseline:** Green (<14 days since update), Yellow (14-30 days), Red (>30 days). Derived from `updatedAt` on partner's projects.
- **Manual override:** Director can set status + note. Override shows a "manual" badge to distinguish from computed.
- **Display:** Health dot on partner cards in Partners view. Tooltip shows breakdown (computed vs override, note if present).

**Rationale:** Auto-computed catches things that slip through. Manual override respects that the Director has context the system doesn't (e.g., partner is heads-down on a breakthrough, not disengaged).

---

## ADR-018: Project Off-Ramps — Status + Closure Report (2026-03-13)

**Context:** Stage-gate model has no exit path. Projects can fail, pivot, or pause. Federal funding compliance requires a record of why a project ended and what happened to the money.

**Decision:** Add `status: 'active' | 'paused' | 'pivoted' | 'closed'` to Project. Transitioning to `closed` or `pivoted` requires a closure form.

- **Closure form fields:** Reason (dropdown: budget, technical, strategic, partner, regulatory, other), lessons learned (text), funding disposition (text).
- **Pipeline behavior:** Paused/closed projects grey out in their stage column. Filterable via status toggle.
- **Audit trail:** Status transitions logged as audit entries with timestamp and actor.
- **Archival deferred to v2** — 18 projects over 9 years won't clutter the Pipeline.

---

## ADR-017: Portfolio Composition as Dashboard Widgets (2026-03-13)

**Context:** No way to answer "are we overweight in materials?" or visualize portfolio balance. Need composition analysis without adding another nav item.

**Decision:** Add 2-3 composition charts to the existing Dashboard view.

- **Sector donut** — project count by sector (mobility, industrial-materials, energy, healthcare, environmental, defense)
- **Stage distribution bar** — project count per stage (from active template)
- **Funding allocation** — existing PIC funding donut, enhanced with per-source breakdown

**Rationale:** Dashboard is the portfolio health view. Composition charts are a natural extension alongside existing stats and trends. Keeps primary nav at 5 items.

---

## ADR-016: Ideas Nav Placement — Secondary with Badge (2026-03-13)

**Context:** Ideas is a core Director workflow but not daily. UX audit flagged it as buried in secondary nav.

**Decision:** Keep Ideas in secondary nav. Add a notification badge showing count of `submitted` ideas awaiting review.

- **Badge logic:** `ideas.filter(i => i.status === 'submitted').length`
- **Display:** "Ideas (3)" in secondary nav when submissions pending, "Ideas" when none.

**Rationale:** Ideas is important but event-driven, not daily. Badge makes it impossible to miss new submissions without promoting it above Risk and Governance in primary nav.

---

## ADR-015: PRISM Score Visibility — Aggregate for Viewers (2026-03-13)

**Context:** Multi-rater PRISM scoring needs access segmentation. Board members seeing individual rater scores could discourage honest evaluation.

**Decision:** Aggregate-only for viewers. Director and evaluators see full detail.

| Audience | Sees |
|-|-|
| Director | All rater names, individual scores, debate zones, AI scorecard |
| Evaluator | Own scores + group aggregates during evaluation session |
| Viewer | Total score, radar chart, ECV only |

**AI Scorecard Import:** Director can enter AI-generated scores as a special rater (type `'ai-generated'`). Scores flow into the same evaluation framework alongside human raters. Input via PRISM drawer "Import AI Scores" action.

---

## ADR-014: Multi-Source Funding — Design Now, Implement Phase 2 (2026-03-13)

**Context:** Real GAC projects draw from multiple grants. Current model has single `fundingSource` string. $85.25M federal funding requires accurate per-source tracking for compliance.

**Decision:** Define `FundingAllocation` type now. Phase 1 UI uses single `fundingSource`. Phase 2 migrates to `fundingSources[]`.

```typescript
interface FundingAllocation {
  sourceId: string;        // references PortfolioConfig.fundingSources
  amount: number;
  percentage?: number;     // computed or manual
  notes?: string;
}
// Phase 2: Project.fundingSources: FundingAllocation[]
```

**Rationale:** Schema readiness without UI complexity. Phase 1 seed data only has single sources. Multi-source becomes real when Turso migration enables proper data entry.

---

## ADR-013: Stage Transition Control — Hybrid Model (2026-03-13)

**Context:** Consortium doesn't own project execution. Partners control milestone completion. But Director needs governance at gate checkpoints.

**Decision:** Hybrid control model using `gateRequired` flag on StageDefinition.

- **Non-gated stages:** Partner (or Director) can advance freely. Administrative progression.
- **Gated stages (`gateRequired: true`):** Only Director can approve advancement. Requires gate review (optionally with PRISM evaluation).
- **Phase 1:** Director-only (single user). Data model supports partner flow.
- **Phase 2+:** Partner role gets self-advance permission for non-gated stages.

**Rationale:** Respects partner autonomy for operational stages while preserving Director control at governance checkpoints. `gateRequired` already exists in StageDefinition schema (ADR-003).

---

## ADR-012: PRISM Drawer Replaces Project Drawer (2026-03-13)

**Context:** PRISM is launched from project detail drawer. Two stacked drawers create WCAG focus-trap issues (2.4.3 Focus Order) and are unusable on mobile.

**Decision:** One drawer on screen at a time. PRISM replaces the project drawer, not stacks on top.

- **Flow:** Project drawer open → "Run Evaluation" → project drawer animates out → PRISM drawer animates in
- **Return:** "← Back to Project" breadcrumb at top of PRISM drawer returns to project detail
- **Focus management:** Single focus trap, standard escape-to-close behavior
- **Mobile:** Full-width drawer, same replace behavior

**Rationale:** Eliminates nested modal accessibility issues. Gives PRISM full drawer width for the 7-criteria scoring interface. Breadcrumb provides clear return path.

---

## ADR-011: Settings Page + Inline Shortcuts (2026-03-13)

**Context:** The app has significant configuration surface — stage templates, AI provider, user roles, report presets, governance data. Need a pattern that works for both initial setup and day-to-day tweaks.

**Decision:** Dedicated `/settings` page as the "admin cockpit" plus inline shortcut links from relevant views.

**Settings page tabs (Director-only):**
- **Profile** — user info, org name, display preferences
- **Stage Templates** — create/edit/delete stage-gate templates, set default
- **AI Provider** — BYOK config: provider, API key, model, test connection
- **Users & Roles** — invite evaluators/viewers, manage role assignments (Clerk) *(Note: Clerk replaced by Better Auth in Phase 4)*
- **Report Presets** — manage saved report template checkbox combinations
- **Portfolio Config** — edit governance structure, performance targets, funding sources

**Inline shortcuts (contextual):**
- Pipeline header: template selector dropdown + ⚙ icon → `/settings#stage-templates`
- PRISM drawer: "AI: Not configured" banner → `/settings#ai-provider`
- Governance view: "Edit" link → `/settings#portfolio-config`
- Report modal: "Manage presets" link → `/settings#report-presets`

**Permission:** `/settings` route protected by Clerk middleware *(Note: Clerk replaced by Better Auth in Phase 4)* — returns 403 for non-director roles. Inline shortcut icons only render for director role.

---

## ADR-010: Next.js over Vite SPA (2026-03-13)

**Context:** Adding Clerk auth and planning for Turso persistence means we need server-side capabilities — route protection, API routes for database operations, server-side session validation. A Vite SPA would require bolting on a separate backend later.

**Decision:** Use Next.js (App Router) instead of Vite + React SPA.

**What this gives us:**
- **Clerk middleware** *(Note: Clerk replaced by Better Auth in Phase 4)* — route protection at the server level (not client-side redirects)
- **API routes** (`app/api/`) — natural home for Turso queries when we migrate from localStorage
- **Server components** — Dashboard and reporting views can render server-side (faster for board members who just need to see data)
- **Vercel deployment** — first-class support, zero config
- **Built-in image optimization** — partner logos in the ecosystem view

**What changes from original plan:**
- Routing: Next.js file-based routing replaces React Router
- State: Zustand still works client-side; server components pass initial data as props
- Build: `next build` replaces `vite build`
- Folder structure shifts to `app/` directory convention

**Updated folder structure:**
```
app/
  layout.tsx                    # Root layout (sidebar, header, health strip)
  page.tsx                      # Dashboard (server component — portfolio stats)
  pipeline/
    page.tsx                    # Pipeline view (client — Kanban/Grid)
  risk/
    page.tsx                    # Risk & Compliance
  governance/
    page.tsx                    # Governance view
  partners/
    page.tsx                    # Partner ecosystem
  ideas/
    page.tsx                    # Ideas pipeline
  reference/
    timeline/page.tsx
    infrastructure/page.tsx
    funding/page.tsx
  settings/
    page.tsx                    # AI provider config, user management
  api/
    projects/route.ts           # Future: Turso CRUD
    ideas/route.ts
    portfolio-config/route.ts
components/                     # Shared components (same structure as before)
store/                          # Zustand slices (client-side state)
types/                          # TypeScript interfaces
lib/                            # Utilities
data/                           # Seed data
```

**Trade-offs:**
- ✅ Server-side route protection, API routes, faster initial load
- ✅ Vercel-native — zero-config deployment
- ❌ More opinionated framework — less flexibility than Vite
- ❌ Server/client component boundary requires discipline ('use client' directives)
- ❌ Slightly slower dev server hot-reload vs Vite (marginal)

---

> **Superseded (2026-03):** Clerk was replaced by Better Auth + `@better-auth/passkey`
> in Phase 4. See phase4-plan.md for rationale. Auth is now self-hosted with
> passkeys, TOTP 2FA, and invite-only sign-up. The original ADR below is retained
> for historical context.

## ADR-009: Real Auth from Day 1 — Clerk (2026-03-13)

**Context:** Multiple users need access — Innovation Director (full control), board members (read-only dashboards), PRISM evaluators (scoring only), partner contacts (idea submission). A role toggle is a demo trick; real auth is needed for a real tool.

**Decision:** Clerk for authentication. Three roles with escalating permissions.

**Why Clerk over Auth.js/NextAuth:**
- Works with plain React SPAs (no Next.js requirement)
- Pre-built UI components (sign-in, sign-up, user management)
- Free tier: 10,000 MAU
- Organization support built-in (GAC = one org, future orgs possible)
- Webhook support for user lifecycle events

**Roles:**
```typescript
type UserRole = 'director' | 'evaluator' | 'viewer';
```

| Permission | Director | Evaluator | Viewer |
|-|-|-|-|
| View Dashboard, Pipeline, Risk, Governance, Partners | ✓ | ✓ | ✓ |
| View project details | ✓ | ✓ | ✓ |
| Edit projects (CRUD, stage transitions) | ✓ | — | — |
| Run PRISM evaluations | ✓ | ✓ | — |
| Submit ideas | ✓ | ✓ | ✓ |
| Manage ideas (promote/decline) | ✓ | — | — |
| Edit portfolio config (governance, KPIs) | ✓ | — | — |
| Export reports | ✓ | ✓ | ✓ |
| Manage users & roles | ✓ | — | — |
| Configure AI provider & settings | ✓ | — | — |

**Implementation notes:**
- Clerk's `<SignedIn>` / `<SignedOut>` components wrap the app shell
- Role stored in Clerk's user metadata (`publicMetadata.role`)
- Permission checks via a `usePermission(action)` hook that reads role from Clerk session
- Phase 1: Director-only (single user behind Clerk login)
- Phase 2+: Invite evaluators and viewers via Clerk's invitation system

**Impact on persistence:** Real auth means the localStorage approach becomes per-user. When we migrate to Turso, user ID becomes a column on all tables. For Phase 1 (localStorage), all users share the same data — acceptable for a small team.

---

## ADR-008: Build-Your-Own Report Export (2026-03-13)

**Context:** Innovation Director needs to produce reports for different audiences — board, committee, federal reporting, partner updates. A single export template can't serve all needs.

**Decision:** Report builder with section checkboxes + preset templates as shortcuts.

**UI:** "Export Report" opens a modal with:
- **Presets row** (one-click shortcuts): Board Summary, Committee Report, Federal Report, Full Portfolio
- **Section checkboxes:**
  - [ ] Portfolio Statistics (funding, project count, trends)
  - [ ] Funding Breakdown (by source)
  - [ ] Project Table (name, stage, partner, ECV score)
  - [ ] Risk Matrix (5×5 grid + top risks)
  - [ ] KPI Progress (2031 targets)
  - [ ] Governance (leadership, advisory council)
  - [ ] Partner Ecosystem
  - [ ] PRISM Scores (latest evaluations)
  - [ ] Timeline (milestones)
  - [ ] Infrastructure
- **Options:** Include/exclude "Data Quality Alerts", date range filter, light/dark theme for export
- **Generate** → opens print-ready HTML in new tab (same pattern as PIC's current export)

**Presets are just saved checkbox combinations.** Users can also save their own custom presets.

**Implementation phase:** Phase 5 (polish). Phase 2 ships with PIC's existing single-export as a stopgap.

---

## ADR-007: PRISM Portfolio Prioritization — Ranked Table + Comparison Matrix (2026-03-13)

**Context:** PRISM serves three purposes: gate reviews (single project), idea triage (single idea), and portfolio prioritization (multi-project comparison). The prioritization use case needs both a quick-scan view and a deep-dive comparison.

**Decision:** Two modes — ranked table for portfolio-level sorting, comparison matrix for head-to-head analysis.

**Ranked table:** Pipeline view gets a "Sort by: ECV Score" option in the sort dropdown. Shows project name, latest ECV, Ps, total PRISM score, stage. Projects without evaluations show "Not scored" and sort to bottom.

**Comparison matrix:** Select 2-5 projects via checkboxes on Pipeline → "Compare (PRISM)" toolbar button → opens comparison drawer with:
- Radar chart overlaying all selected projects' 7-criteria scores
- Table: ECV, Ps, PV, total cost for each project side-by-side
- Visual highlights on criteria where projects diverge most (helps focus discussion)

**Implementation phase:** Ranked table in Phase 2 (it's just a sort option). Comparison matrix in Phase 3 (part of PRISM integration).

---

## ADR-006: Ideas Pipeline — Internal + External with Attribution (2026-03-13)

**Context:** "Open innovation" is a core part of the Innovation Director role. Ideas should come from partner companies, advisory council members, startup founders — not just the internal team. But the Director needs to control what enters the pipeline.

**Decision:** Combine external submission with originator attribution. Ideas track both `submittedBy` (who entered it) and `nominatedBy` (who originated it, with their organization and role).

**Idea schema update:**
```typescript
interface Idea {
  id: string;
  title: string;
  description: string;
  submittedBy: string;              // who entered it into the system
  nominatedBy?: {                   // who originated it
    name: string;
    organization?: string;          // e.g., "University of Akron", "Goodyear"
    role?: string;                  // e.g., "Advisory Council Member"
  };
  source: 'internal' | 'partner' | 'advisory-council' | 'community' | 'accelerator';
  timestamp: string;
  status: 'submitted' | 'under-review' | 'promoted' | 'declined';
  evaluation?: PrismEvaluation;
  declineReason?: string;           // if declined, why
}
```

**External submission flow (future — not Phase 1):**
- Shareable link (no auth) → simple form: title, description, name, org
- Lands in "submitted" status — requires internal review before entering pipeline
- Phase 1: Director enters ideas manually with nomination attribution
- Phase 2+: Public submission form with optional email notification to Director

**Rationale:** Attribution builds goodwill with the ecosystem ("your idea made it into our pipeline"), external submission lowers the barrier for open innovation, and review gating prevents spam/noise.

---

## ADR-005: BYOK AI Integration — Provider-Agnostic with Placeholders (2026-03-13)

**Context:** InnovationOS uses Gemini client-side for next-action suggestions. AI-PRISM generates structured prompts for copy-paste. The mega-app has 4 potential AI touchpoints (next steps, PRISM analysis, idea triage, portfolio insights). But the deploying organization may use any model — Gemini, Claude, GPT, or a local model.

**Decision:** Design a provider-agnostic AI service interface. Ship with placeholder UI ("AI Insights" buttons that show "Configure your AI provider in Settings"). No hardcoded Gemini dependency.

**Schema:**
```typescript
interface AiProvider {
  id: string;
  name: string;                    // 'openai' | 'anthropic' | 'google' | 'ollama' | 'custom'
  apiKey: string;                  // BYOK — user provides their own key
  baseUrl?: string;                // for custom/self-hosted endpoints
  model: string;                   // e.g., 'claude-sonnet-4-6', 'gemini-2.5-flash'
}

interface AiService {
  suggestNextSteps(project: Project): Promise<string[]>;
  analyzePrismScores(evaluation: PrismEvaluation, project: Project): Promise<string>;
  triageIdea(idea: Idea, existingProjects: Project[]): Promise<IdeaTriage>;
  portfolioInsights(projects: Project[], config: PortfolioConfig): Promise<string[]>;
}
```

**Implementation plan:**
- Phase 1-4: Placeholder buttons with "Configure AI provider" tooltip
- Phase 5: Settings page with API key input, model selector, test connection button
- Phase 5+: Implement AiService with OpenAI-compatible API (covers Gemini, Claude, GPT, Ollama, any OpenAI-compatible endpoint)

**Rationale:** BYOK respects that GAC (or any org) may have security/procurement constraints on which AI vendors they can use. An OpenAI-compatible interface covers ~90% of providers with one implementation.

---

## ADR-004: Unified Risk Model with Optional projectId (2026-03-13)

**Context:** PIC has 6 portfolio-wide risks. InnovationOS has per-project risks. These serve different audiences (board vs PM) but belong on the same risk matrix for a complete picture.

**Decision:** Single risk list with `projectId?: string`. Null = portfolio-level risk. All risks render on one 5×5 matrix with visual differentiation:
- Portfolio risks: larger square markers
- Project risks: smaller circle markers
- Filter toggle: Portfolio only / All / By project

**Rejected alternatives:**
- Separate lists (A): Can't cross-reference when a board member asks "which projects drive this risk?"
- Hierarchical roll-up (C): YAGNI — aggregation rules are complex, only valuable at 50+ projects. GAC has 18.

**Schema:** Already supported — `Risk.projectId` is optional in the data model.

---

## ADR-003: Configurable Stage-Gate Templates (2026-03-13)

**Context:** GAC's portfolio spans diverse projects — some companies have their own stage-gate systems, others don't. PIC itself hasn't finalized its stage-gate model yet (was discussed in the interview process). A rigid 7-stage pipeline would force a one-size-fits-all model onto a heterogeneous portfolio.

**Decision:** Stage definitions are configurable, stored in `PortfolioConfig.stageTemplates[]`. The system ships with 2-3 built-in templates. Organizations can create custom templates. Each project references a template ID.

**Built-in templates:**
- **PIC Default:** Ideation → Feasibility → Development → Execution → Commercialization → Completed → On-Hold
- **Grant Lifecycle:** Pre-Award → Award Active → Execution → Reporting → Closeout
- **Startup/Accelerator:** Application → Cohort → Pilot → Scale → Graduate

**Schema addition:**
```typescript
interface StageTemplate {
  id: string;
  name: string;
  description: string;
  stages: StageDefinition[];
  isBuiltIn: boolean;     // built-in templates can't be deleted
}

interface StageDefinition {
  id: string;
  name: string;
  order: number;
  color: string;          // for Kanban column headers
  gateRequired: boolean;  // does advancing require a gate review?
}
```

**Impact:** Kanban columns are dynamic (rendered from template). Project.stage becomes a `stageId` string referencing the active template. Filters and reports group by stage name, not hardcoded enum.

**Trade-off:** More complex than a fixed enum. Worth it because the portfolio is genuinely heterogeneous and GAC specifically asked about this.

---

## ADR-002: SQLite / Turso for Persistence (2026-03-13)

**Context:** All three source apps use localStorage. This works for single-user demos but breaks for multi-user access (board members viewing dashboards, multiple evaluators scoring projects) and has a 5MB size limit.

**Decision:** SQLite via Turso as the target database. Start with localStorage behind a repository abstraction, migrate to Turso when multi-user is needed.

**Why SQLite/Turso:**
- Simple schema — no ORM needed, maps cleanly to our TypeScript types
- Edge-compatible — works from Vercel serverless
- Free tier generous (500 DBs, 9GB, 25M reads/month)
- Embedded replicas available for offline-first if needed
- Tiny client library

**Why NOT Postgres/Supabase:**
- Overkill for <100 projects
- Row-level security adds auth complexity we don't need yet
- PostgREST API is an unnecessary translation layer

**Why NOT MongoDB:**
- Data is highly relational (projects → evaluations → scenarios → scores)
- Document model would lead to denormalization headaches

**Migration path:** Swap `createLocalStorageRepo()` for `createTursoRepo()` in one file. Components never know.

---

## ADR-001: InnovationOS Project as Single Source of Truth (2026-03-13)

**Context:** Three apps have three incompatible data models. InnovationOS has the richest Project type (tasks, risks, milestones, audit log). AI-PRISM has a separate Project for scoring. PIC has static portfolio data.

**Decision:** InnovationOS's Project type is the canonical data model, extended with PIC fields (fundingSource, sector, partnerName) and PRISM evaluations nested as `project.evaluations[]`. PIC's static data transforms into seed data on first load.

**Consequence:** PRISM evaluations are a computed property of a project, not a standalone entity. PIC's reporting views are read-only lenses over live project data, not a separate data store.
