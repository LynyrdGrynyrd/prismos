# Data Model — PIC InnovationOS

> **Historical document — describes the legacy PIC InnovationOS `Project` schema.**
> The PrismOS canonical schema is `PrismProject` in `types/prism-project.ts` (different shape:
> `processVariant`, `trackType`, `gateNumber`, `canvas`, `prismEvaluations`, etc.). The legacy
> `Project` type in `types/project.ts` is preserved for backward compatibility but is no longer
> the source of truth for new development.

## Design Principle

InnovationOS's `Project` type is the single source of truth. PRISM evaluations are nested per-project. PIC's portfolio-level data (governance, KPIs, partners) lives in a separate store slice.

## Core Entities

### Project (extended from InnovationOS)

```typescript
interface Project {
  // Identity
  id: string;
  name: string;
  description: string;

  // Classification
  stageTemplateId: string;      // references a StageTemplate
  stageId: string;              // references a StageDefinition within the template
  gateStatus: GateStatus;       // Idle | In Review
  projectType: ProjectType;     // Stage Gate X-press | Light | Full
  priority: PriorityLevel;      // High | Medium | Low
  status: ProjectStatus;        // Active | Paused | Pivoted | Closed (ADR-018)
  sector: string;               // mobility | industrial-materials | energy | healthcare | environmental | defense
  productLine?: string;         // optional — for NeoGraf-style categorization

  // Funding (from PIC)
  fundingSource?: string;       // Phase 1: single source
  fundingAmount?: number;
  // fundingSources?: FundingAllocation[];  // Phase 2: multi-source (ADR-014)
  tier?: string;                // 'Core Research' | 'Applied Development' | 'Startup/Synthe6'

  // Closure (ADR-018 — required when status is 'closed' or 'pivoted')
  closureReport?: ClosureReport;

  // People
  partnerName: string;
  projectLead?: string;
  teamMembers: TeamMember[];
  stakeholders: Stakeholder[];

  // Planning
  startDate?: string;
  targetCompletionDate?: string;
  tasks: Task[];
  milestones: Milestone[];
  deliverables: Deliverable[];
  risks: Risk[];

  // Financials
  budgetCapEx?: number;
  budgetOpEx?: number;
  revenueProjections: RevenueProjection[];

  // PRISM evaluations (nested — one per review occasion)
  evaluations: PrismEvaluation[];

  // Metadata
  auditLog: AuditLogEntry[];
  comments: Comment[];
  createdAt: string;
  updatedAt: string;
}
```

### PrismEvaluation (from AI-PRISM)

```typescript
interface PrismEvaluation {
  id: string;
  evaluationDate: string;
  triggeredBy: 'gate-review' | 'idea-triage' | 'portfolio-rank';
  scenarios: Scenario[];
  activeScenarioId: string;
}

interface Scenario {
  scenarioId: string;
  name: string;
  evaluationMode: 'individual' | 'group';
  raters: Rater[];
  financials: Financials;
  calculations: Calculations;
}

interface Rater {
  id: string;
  name: string;
  type: 'human' | 'ai-generated';  // ADR-015: AI scorecard import
  scores: Record<string, number>;  // subFactorId → 0-10
}

interface Financials {
  developmentCost: number;
  commercializationCost: number;
  discountRate: number;
  cashFlows: { id: string; year: number; value: number }[];
}

interface Calculations {
  mainScores: Record<string, number>;  // criterionId → weighted score
  totalScore: number;
  ps: number;   // Probability of Success (%) — DEPRECATED COEFFICIENTS in this snippet.
                // CLAUDE.md "Ps Model: Lookup Table Default" forbids slope=1.29/intercept=-27.61.
                // PrismOS uses DEFAULT_PS_MODEL (16-point Cooper 2025 lookup table) in data/constants.ts.
  pv: number;   // Present Value ($): PV = Σ(cashFlow[i] / (1 + rate)^year[i])
  ecv: number;  // Expected Commercial Value ($): ECV = (Ps/100) × PV - (devCost + commCost)
}
```

### Risk (unified from PIC + InnovationOS)

```typescript
interface Risk {
  id: string;
  projectId?: string;       // null = portfolio-level risk
  description: string;
  likelihood: number;        // 1-5
  impact: number;            // 1-5
  score: number;             // likelihood × impact (computed)
  owner: string;
  mitigation: string;
  status: 'active' | 'mitigated' | 'accepted' | 'closed';
  category?: string;         // regulatory | financial | technical | operational | staffing
}
```

### PortfolioConfig (from PIC — portfolio-level, not per-project)

```typescript
interface PortfolioConfig {
  fundingSources: FundingSource[];
  governanceStructure: GovernanceStructure;
  performanceTargets: PerformanceTargets;
  quarterlySnapshots: QuarterlySnapshot[];
  partnerEcosystem: Partner[];
  investingPartners: InvestingPartner[];  // display-only logo grid
  timelineMilestones: TimelineMilestone[];
  infrastructure: InfrastructureItem[];
  riskRegister: RiskRegisterEntry[];      // portfolio-level risk register
  stageTemplates: StageTemplate[];        // configurable stage-gate templates (ADR-003)
}

// Display-only partner entry for logo grids (cornerstone + investing)
interface InvestingPartner {
  name: string;
  url?: string;
  logo?: string;
}

// Portfolio-level risk register entry (distinct from project Risk)
interface RiskRegisterEntry {
  id: string;
  description: string;
  likelihood: number;            // 1-5
  impact: number;                // 1-5
  category: string;
  mitigation: string;
  owner: string;
  status: string;
}

interface FundingSource {
  id: string;
  name: string;
  source: string;
  totalAmount: number;
  matchAmount?: number;          // co-investment required by grant
  status: string;
  awardDate?: string;
}

interface PerformanceTargets {
  deadline: string;
  metrics: {
    jobsCreated: number;
    workersTrainedSTEM: number;
    researchFundingAttracted: number;
    economicImpactAdded: number;
    workforcePlacements: number;
    [key: string]: number;
  };
}

interface Partner {
  id: string;
  name: string;
  type: 'cornerstone' | 'investing' | 'research' | 'community';
  logoUrl?: string;
  website?: string;                    // ADR-021: organization URL
  sector?: string;                     // ADR-021: industry sector
  projects: string[];                  // project IDs
  contacts: Contact[];                 // ADR-021: key people at org
  relationship?: RelationshipStatus;   // ADR-021: engagement tracking
  health?: PartnerHealth;              // ADR-019: computed + manual override
}
```

### FundingOpportunity (ADR-020 — Funding Pipeline)

```typescript
interface FundingOpportunity {
  id: string;
  title: string;
  agency: string;                          // e.g., "NSF", "DOE", "Ohio DMAP", "EDA"
  description?: string;
  amount: number;                          // target award amount
  matchRequired?: number;                  // co-investment required ($ or %)
  deadline?: string;                       // application deadline (ISO date)
  stage: FundingOpportunityStage;
  awardProbability: number;                // 0-100, used for weighted pipeline forecast
  requirements?: string;                   // eligibility summary

  // Program officer — #1 predictor of federal grant success
  programOfficer?: {
    name: string;
    email?: string;
    lastContact?: string;                  // ISO date of last interaction
    notes?: string;                        // e.g., "Discussed Q3 pre-app, positive signal"
  };

  // Linked portfolio projects (denormalized — normalize in Turso)
  projectIds: string[];                    // projects that would be featured in application

  // Tracking
  notes?: string;
  submittedDate?: string;                  // when application was submitted
  decisionDate?: string;                   // expected or actual decision date
  awardedFundingSourceId?: string;         // link to FundingSource when awarded
  createdAt: string;
  updatedAt: string;
}

type FundingOpportunityStage =
  | 'researching'     // discovered, evaluating fit
  | 'shortlisted'     // good fit, gathering requirements
  | 'writing'         // application in progress
  | 'submitted'       // application sent
  | 'under-review'    // agency reviewing
  | 'awarded'         // won — create FundingSource entry
  | 'declined';       // not awarded
```

### Contact (ADR-021 — shared by Partner and FundingOpportunity)

```typescript
interface Contact {
  id: string;
  name: string;
  title?: string;
  email?: string;
  phone?: string;
  notes?: string;
}
```

### RelationshipStatus (ADR-021 — on Partner entity)

```typescript
interface RelationshipStatus {
  stage: 'prospect' | 'active' | 'dormant' | 'closed';
  lastEngagement?: string;      // ISO date
  nextAction?: string;          // e.g., "Schedule Q2 review meeting"
  nextActionDate?: string;      // ISO date
  notes?: string;
}
```

### Idea (from InnovationOS)

```typescript
interface Idea {
  id: string;
  title: string;
  description: string;
  submittedBy: string;
  nominatedBy?: {                // ADR-006: attribution
    name: string;
    organization?: string;
    role?: string;
  };
  source: 'internal' | 'partner' | 'advisory-council' | 'community' | 'accelerator';  // ADR-006
  timestamp: string;
  status: 'submitted' | 'under-review' | 'promoted' | 'declined';
  evaluation?: PrismEvaluation;  // optional — scored via lightweight PRISM
  declineReason?: string;        // ADR-006: required when status is 'declined'
}
```

### StageTemplate (configurable — see ADR-003)

```typescript
interface StageTemplate {
  id: string;
  name: string;
  description: string;
  stages: StageDefinition[];
  isBuiltIn: boolean;
}

interface StageDefinition {
  id: string;
  name: string;
  order: number;
  color: string;
  gateRequired: boolean;
}
```

Built-in templates:
- **PIC Default:** Ideation → Feasibility → Development → Execution → Commercialization → Completed → On-Hold
- **Grant Lifecycle:** Pre-Award → Award Active → Execution → Reporting → Closeout
- **Startup/Accelerator:** Application → Cohort → Pilot → Scale → Graduate

### ImpactEntry (ADR-022 — Economic Impact Ledger)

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

### QuarterlySnapshot (ADR-023 — enhanced from existing)

```typescript
interface QuarterlySnapshot {
  id: string;
  quarter: string;                  // e.g., "2026-Q1"
  capturedAt: string;
  projectCounts: Record<string, number>;  // by stage
  projectsByStatus: Record<ProjectStatus, number>;
  sectorDistribution: Record<string, number>;
  totalFunding: number;
  fundingBySource: Record<string, number>;
  kpiProgress: Record<string, number>;
  riskSummary: { high: number; medium: number; low: number };
  partnerHealth: { green: number; yellow: number; red: number };
  ideasCount: { submitted: number; promoted: number; declined: number };
  pipelineValue: number;            // total FundingOpportunity amount in active stages
}
```

### MembershipRecord + RevenueEntry (ADR-024 — Sustainability Tracking)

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
  date: string;
  partnerId?: string;
  fundingSourceId?: string;
  description?: string;
}
```

### WorkforcePlacement (ADR-028 — Workforce Pipeline)

```typescript
interface WorkforcePlacement {
  id: string;
  name: string;                          // person placed
  type: 'intern' | 'co-op' | 'full-time' | 'apprentice' | 'training';
  projectId?: string;
  partnerId?: string;                    // hosting organization
  universityPartnerId?: string;          // source institution
  startDate: string;
  endDate?: string;
  outcome?: 'hired' | 'continued-research' | 'patent-contribution' | 'completed' | 'withdrew';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

### TRLEntry (ADR-030 — Technology Readiness Level tracking)

```typescript
interface TRLEntry {
  level: number;       // 1-9 (NASA/DOE standard)
  date: string;
  evidence: string;    // what demonstrated this level
  assessedBy?: string;
}
// Added to Project: trlHistory: TRLEntry[]; currentTRL: number;
```

### GateDecision (ADR-031 — Pivot/Kill Decision Log)

```typescript
interface GateDecision {
  id: string;
  projectId: string;
  gateId: string;
  date: string;
  decision: 'advance' | 'hold' | 'pivot' | 'kill';
  rationale: string;
  keyMetrics?: string;
  conditions?: string;
  dissentingNotes?: string;
  decidedBy: string;
  prismEvaluationId?: string;
}
```

### CostShareEntry (ADR-032 — Cost-Share & Co-Investment Ledger)

```typescript
interface CostShareEntry {
  id: string;
  projectId: string;
  fundingSourceId: string;
  partnerId: string;
  type: 'cash' | 'in-kind-labor' | 'in-kind-equipment' | 'in-kind-facilities' | 'third-party';
  amount: number;
  valuationMethod?: string;
  date: string;
  evidenceReference?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

### PreCompetitiveBoundary (ADR-033 — added to Project)

```typescript
interface PreCompetitiveBoundary {
  scope: string;
  exclusions: string;
  dataAccessPolicy: string;
  publicationPolicy?: string;
  approvedBy?: string;
  approvedDate?: string;
}
// Added to Project: preCompetitiveBoundary?: PreCompetitiveBoundary;
```

### IPDisclosure (ADR-034 — IP Disclosure & Patent Registry)

```typescript
interface IPDisclosure {
  id: string;
  title: string;
  projectId: string;
  universityPartnerId?: string;
  inventors: string[];
  disclosureDate: string;
  bayhDoleStatus: 'pending' | 'elected' | 'waived' | 'government-use';
  patentFamilyId?: string;
  filingDate?: string;
  ownershipStakes: { entity: string; percentage: number }[];
  licensingStatus: 'unlicensed' | 'in-negotiation' | 'licensed' | 'royalty-active';
  commercializationStage?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

### RegionalAsset (ADR-035 — Regional Asset Map)

```typescript
interface RegionalAsset {
  id: string;
  name: string;
  type: 'company' | 'university-lab' | 'testing-facility' | 'shared-equipment' | 'workforce-program' | 'infrastructure' | 'incubator';
  organization: string;
  partnerId?: string;
  specializations: string[];
  location?: string;
  description?: string;
  contactInfo?: string;
  availableToMembers: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

## Enums

```typescript
type UserRole = 'director' | 'evaluator' | 'viewer';  // ADR-009
type GateStatus = 'idle' | 'in-review';
type ProjectType = 'xpress' | 'light' | 'full';
type PriorityLevel = 'high' | 'medium' | 'low';
type ProjectStatus = 'active' | 'paused' | 'pivoted' | 'closed';  // ADR-018
// Note: ProjectStage is now dynamic — defined by StageTemplate, not a fixed enum
type FundingOpportunityStage = 'researching' | 'shortlisted' | 'writing' | 'submitted' | 'under-review' | 'awarded' | 'declined';  // ADR-020
type RelationshipStage = 'prospect' | 'active' | 'dormant' | 'closed';  // ADR-021
type ImpactCategory = 'jobs-created' | 'jobs-retained' | 'workforce-trained' | 'research-funding-attracted' | 'capital-invested' | 'patents-filed' | 'companies-formed' | 'economic-impact';  // ADR-022
type MembershipStatus = 'active' | 'pending-renewal' | 'lapsed' | 'prospect';  // ADR-024
type PlacementType = 'intern' | 'co-op' | 'full-time' | 'apprentice' | 'training';  // ADR-028

// ADR-018: Closure report (required when status is 'closed' or 'pivoted')
interface ClosureReport {
  reason: 'budget' | 'technical' | 'strategic' | 'partner' | 'regulatory' | 'other';
  lessonsLearned: string;
  fundingDisposition: string;
  closedAt: string;
  closedBy: string;
}

// ADR-014: Multi-source funding (Phase 2)
interface FundingAllocation {
  sourceId: string;        // references PortfolioConfig.fundingSources
  amount: number;
  percentage?: number;     // computed or manual
  notes?: string;
}

// ADR-019: Partner health metrics
interface PartnerHealth {
  computed: 'green' | 'yellow' | 'red';   // auto from days since last update
  override?: {
    status: 'green' | 'yellow' | 'red';
    note: string;
    setBy: string;
    setAt: string;
  };
}
```

## Store Slices

| Slice | Owns | Persisted |
|-|-|-|
| `project-slice` | Project[], CRUD, stage transitions, audit trail | Yes (localStorage → Turso) |
| `portfolio-slice` | PortfolioConfig (governance, KPIs, partners, funding) | Yes |
| `prism-slice` | Active PRISM evaluation state (current drawer session) | Session only |
| `ideas-slice` | Idea[], submission, promotion to project | Yes |
| `filter-slice` | Active filters, sort, view mode | Session only |
| `funding-pipeline-slice` | FundingOpportunity[], pipeline CRUD, stage transitions (ADR-020) | Yes (localStorage → Turso) |
| `impact-slice` | ImpactEntry[], CRUD, roll-up calculations (ADR-022) | Yes (localStorage → Turso) |
| `revenue-slice` | MembershipRecord[], RevenueEntry[], churn alerts (ADR-024) | Yes (localStorage → Turso) |
| `workforce-slice` | WorkforcePlacement[], CRUD, KPI roll-ups (ADR-028) | Yes (localStorage → Turso) |
| `cost-share-slice` | CostShareEntry[], match ratio tracking (ADR-032) | Yes (localStorage → Turso) |
| `ip-slice` | IPDisclosure[], patent/licensing tracking (ADR-034) | Yes (localStorage → Turso) |
| `asset-map-slice` | RegionalAsset[], ecosystem inventory (ADR-035) | Yes (localStorage → Turso) |
| `gate-decision-slice` | GateDecision[], stage-gate approval tracking | Yes (localStorage → Turso) |
| `governance-slice` | GovernanceEvent[], calendar and meeting state | Yes (localStorage → Turso) |

## Seed Data Strategy

On first load (no localStorage data found):
1. Transform PIC's `PORTFOLIO_DATA` into 18 `Project` objects
2. Load `PortfolioConfig` from PIC's governance/KPI/partner data
3. Set `quarterlySnapshots` with Q3 2025, Q4 2025, Q1 2026 baseline
4. Write to localStorage

This gives the app a fully populated, realistic state on Day 1.
