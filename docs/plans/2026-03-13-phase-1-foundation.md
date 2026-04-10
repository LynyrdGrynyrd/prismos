> **Historical plan.** Tech references below (Clerk, Turso, `src/` paths)
> reflect the original architecture. See phase4-plan.md for the current
> stack (Better Auth, Drizzle/libsql, repo-root layout).

# Phase 1: Foundation — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Scaffold the PIC InnovationOS Next.js app with auth, type system, repository abstraction, seed data, and the app shell (sidebar, header, health strip, routing).

**Architecture:** Next.js 15 App Router with Clerk auth, Zustand client state, Zod-validated localStorage persistence behind a repository abstraction. PIC's real GAC portfolio data seeds the app on first load. All views are route-based; PRISM is a drawer (not a route).

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS, shadcn/ui, Lucide icons, Clerk, Zustand, Immer, Zod, Recharts

**Source apps (reference only — do not modify):**
- PIC Dashboard: `C:\Users\jswanson\OneDrive - NeoGraf Solutions, LLC\01_Projects\_Consulting\__Resume\Submitted\2026-02_GAC_DirInnovation\pic-portfolio-dashboard\`
- InnovationOS: `C:\Users\jswanson\dyad-apps\InnovationOS-Demo\`
- AI-PRISM: `C:\Users\jswanson\dyad-apps\AI-PRISM\`

**Design docs:**
- `docs/plans/2026-03-13-mega-app-design.md` — approved design
- `docs/architecture/data-model.md` — unified schema
- `docs/architecture/navigation.md` — layout + routes
- `docs/architecture/persistence.md` — repository pattern
- `docs/architecture/decisions.md` — ADR-001 through ADR-019

## Implementation Status

Updated: 2026-03-15

- Task 1 complete — Next.js 15 scaffold created, shadcn/ui initialized, Vitest configured, build verified.
- Task 2 complete — Unified type system created under `types/` with Zod schemas and exports, `tsc --noEmit` verified.
- Task 3 complete — Repository abstraction implemented under `repo/` with Zod-validated localStorage persistence, `tsc --noEmit`, and build verified.
- Task 4 complete — Seed data implemented under `data/` with 18 GAC projects and portfolio config mapped from PIC source data, `tsc --noEmit`, and build verified.
- Task 5 complete — Zustand store, module-level repository reference, and five slices are implemented under `store/`, `tsc --noEmit`, and build verified.
- Task 6 complete — PRISM calculation utilities are implemented under `lib/`, ported from AI-PRISM, and verified with `tsc --noEmit` and `npm run build`.
- Task 7 complete — Clerk auth scaffolding, middleware, auth pages, permissions, and sign-out cleanup are implemented and verified with `tsc --noEmit` and `npm run build`.
- Task 8 complete — App shell, sidebar, header, health strip, route placeholders, and custom error pages are implemented and verified with `tsc --noEmit`, `npm run build`, and a live dev server.
- **Phase 1 audit complete (2026-03-15)** — 5-agent audit against source apps. PRISM engine, shell, auth, repo all pass. 4 HIGH corrections identified (Synthe6 seed data, partner completeness, filter slice, ideas slice). See `docs/architecture/phase-1-audit-corrections.md`.
- Task 9 complete — Settings skeleton with stage template viewer is implemented and verified with `tsc --noEmit` and `npm run build`.
- Task 10 complete — Theme and store providers are wired into the root layout, repository hydration is active, and the app runs live with seeded localStorage data.

---

## Task 1: Next.js Project Scaffold

**Files:**
- Create: `package.json`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.mjs`, `next.config.ts`, `.gitignore`, `.env.local.example`
- Create: `app/layout.tsx`, `app/globals.css`, `app/page.tsx`

**Step 1: Initialize Next.js project**

Run from `C:\Users\jswanson\Projects\pic-innovationos`:

```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*" --use-npm
```

Answer prompts: Yes to all defaults. If it asks about Turbopack, say yes.

Expected: Project scaffolded with `app/` directory, `tailwind.config.ts`, `package.json`.

**Step 2: Install core dependencies**

```bash
npm install zustand immer zod recharts@2.13.3 lucide-react sonner next-themes react-hook-form @hookform/resolvers @tanstack/react-table
npm install -D @types/node vitest @testing-library/react @testing-library/jest-dom tailwindcss-animate
```

**Step 3: Install shadcn/ui**

```bash
npx shadcn@latest init
```

When prompted:
- Style: Default
- Base color: Slate
- CSS variables: Yes

Then add core components:

```bash
npx shadcn@latest add button card badge table tabs dialog sheet tooltip select input textarea separator scroll-area dropdown-menu avatar progress sidebar command form label sonner
```

**Step 4: Create `.env.local.example`**

Create: `C:\Users\jswanson\Projects\pic-innovationos\.env.local.example`

```env
# Clerk Auth
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/
```

**Step 5: Configure dark mode and Vitest**

Add `darkMode: 'class'` to `tailwind.config.ts` so dark mode works when added later without touching every component.

Create `vitest.config.ts`:
```typescript
import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
```

Add to `package.json` scripts: `"test": "vitest run", "test:watch": "vitest"`

**Note:** Recharts 2.13.3 has `defaultProps` deprecation warnings in React 19. These are console warnings only, not errors. Recharts v3 (React 19 native) is alpha. Accept the warnings for Phase 1.

**Step 6: Verify the scaffold builds**

```bash
npm run build
```

Expected: Build succeeds with zero errors.

**Step 7: Commit**

```bash
git add -A
git commit -m "feat: scaffold Next.js 15 project with shadcn/ui, Vitest, and core dependencies"
```

---

## Task 2: Unified Type System

**Files:**
- Create: `types/project.ts`
- Create: `types/prism.ts`
- Create: `types/portfolio.ts`
- Create: `types/idea.ts`
- Create: `types/stage-template.ts`
- Create: `types/index.ts`

**Context:** Port types from the three source apps into a unified schema. The canonical data model is in `docs/architecture/data-model.md`. Key differences from source apps:
- InnovationOS uses Zod-inferred types; we define interfaces + Zod schemas together
- AI-PRISM's `Project` becomes our `PrismEvaluation` (nested in Project)
- PIC's static data becomes `PortfolioConfig`
- Rater gains `type: 'human' | 'ai-generated'` (ADR-015)
- Project gains `status: ProjectStatus` (ADR-018) and `closureReport?: ClosureReport`

**Step 1: Create `types/project.ts`**

```typescript
import { z } from 'zod';
// NOTE: one-way dependency — project imports from prism, prism must NEVER import from project
import { PrismEvaluationSchema } from './prism';

// Enums
export const GateStatusEnum = z.enum(['idle', 'in-review']);
export const ProjectTypeEnum = z.enum(['xpress', 'light', 'full']);
export const PriorityLevelEnum = z.enum(['high', 'medium', 'low']);
export const ProjectStatusEnum = z.enum(['active', 'paused', 'pivoted', 'closed']);
export const ClosureReasonEnum = z.enum(['budget', 'technical', 'strategic', 'partner', 'regulatory', 'other']);

export type GateStatus = z.infer<typeof GateStatusEnum>;
export type ProjectType = z.infer<typeof ProjectTypeEnum>;
export type PriorityLevel = z.infer<typeof PriorityLevelEnum>;
export type ProjectStatus = z.infer<typeof ProjectStatusEnum>;
export type ClosureReason = z.infer<typeof ClosureReasonEnum>;

// Sub-entities
export const TaskSchema = z.object({
  id: z.string(),
  description: z.string(),
  startDate: z.string().optional(),
  dueDate: z.string(),
  completed: z.boolean(),
  assignedTo: z.string().optional(),
  priority: PriorityLevelEnum.optional(),
  dependencies: z.array(z.string()).optional(),
});

export const MilestoneSchema = z.object({
  id: z.string(),
  name: z.string(),
  date: z.string(),
});

export const DeliverableSchema = z.object({
  id: z.string(),
  name: z.string(),
  completed: z.boolean(),
});

export const RiskSchema = z.object({
  id: z.string(),
  projectId: z.string().optional(), // null = portfolio-level (ADR-004)
  description: z.string(),
  likelihood: z.number().min(1).max(5),
  impact: z.number().min(1).max(5),
  score: z.number(), // likelihood × impact (computed)
  owner: z.string(),
  mitigation: z.string(),
  status: z.enum(['active', 'mitigated', 'accepted', 'closed']),
  category: z.string().optional(),
});

export const TeamMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  allocation: z.number().min(0).max(100),
});

export const StakeholderSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  interest: z.string().optional(),
});

export const RevenueProjectionSchema = z.object({
  year: z.number(),
  amount: z.number(),
});

export const AuditLogEntrySchema = z.object({
  timestamp: z.string(),
  user: z.string(),
  change: z.string(),
});

export const CommentSchema: z.ZodType<any> = z.lazy(() =>
  z.object({
    id: z.string(),
    user: z.string(),
    timestamp: z.string(),
    text: z.string(),
    replies: z.array(CommentSchema).optional(),
  })
);

export const ClosureReportSchema = z.object({
  reason: ClosureReasonEnum,
  lessonsLearned: z.string(),
  fundingDisposition: z.string(),
  closedAt: z.string(),
  closedBy: z.string(),
});

export const ProjectSchema = z.object({
  // Identity
  id: z.string(),
  name: z.string(),
  description: z.string(),

  // Classification
  stageTemplateId: z.string(),
  stageId: z.string(),
  gateStatus: GateStatusEnum,
  projectType: ProjectTypeEnum,
  priority: PriorityLevelEnum,
  status: ProjectStatusEnum,
  sector: z.string(),
  productLine: z.string().optional(),

  // Funding
  fundingSource: z.string().optional(),
  fundingAmount: z.number().optional(),
  tier: z.string().optional(),

  // People
  partnerName: z.string(),
  projectLead: z.string().optional(),
  teamMembers: z.array(TeamMemberSchema),
  stakeholders: z.array(StakeholderSchema),

  // Planning
  startDate: z.string().optional(),
  targetCompletionDate: z.string().optional(),
  tasks: z.array(TaskSchema),
  milestones: z.array(MilestoneSchema),
  deliverables: z.array(DeliverableSchema),
  risks: z.array(RiskSchema),

  // Financials
  budgetCapEx: z.number().optional(),
  budgetOpEx: z.number().optional(),
  revenueProjections: z.array(RevenueProjectionSchema),

  // PRISM
  evaluations: z.array(PrismEvaluationSchema),

  // Closure (ADR-018)
  closureReport: ClosureReportSchema.optional(),

  // Metadata
  auditLog: z.array(AuditLogEntrySchema),
  comments: z.array(CommentSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Task = z.infer<typeof TaskSchema>;
export type Milestone = z.infer<typeof MilestoneSchema>;
export type Deliverable = z.infer<typeof DeliverableSchema>;
export type Risk = z.infer<typeof RiskSchema>;
export type TeamMember = z.infer<typeof TeamMemberSchema>;
export type Stakeholder = z.infer<typeof StakeholderSchema>;
export type RevenueProjection = z.infer<typeof RevenueProjectionSchema>;
export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>;
export type Comment = z.infer<typeof CommentSchema>;
export type ClosureReport = z.infer<typeof ClosureReportSchema>;
export type Project = z.infer<typeof ProjectSchema>;
```

**Step 2: Create `types/prism.ts`**

Port from AI-PRISM's `src/types.ts` + `src/schemas.ts` + `src/constants.ts`:

```typescript
import { z } from 'zod';

// PRISM criteria constants (from AI-PRISM src/constants.ts)
export interface SubFactor {
  id: string;
  name: string;
  desc: string;
}

export interface Criterion {
  id: string;
  name: string;
  weight: number;
  subFactors: SubFactor[];
}

export const PRISM_CRITERIA: Criterion[] = [
  {
    id: 'PA', name: 'Product Advantage', weight: 2.8, subFactors: [
      { id: 'PA1', name: 'Unique features', desc: 'Low: Me-too | High: Differentiated' },
      { id: 'PA2', name: 'Superior quality', desc: 'Low: Same as comp. | High: Clearly superior' },
      { id: 'PA3', name: 'Better value proposition', desc: 'Low: No clear value | High: Compelling value' },
    ]
  },
  {
    id: 'MA', name: 'Market Attractiveness', weight: 1.8, subFactors: [
      { id: 'MA1', name: 'Market size/potential', desc: 'Low: Small, niche | High: Large, significant' },
      { id: 'MA2', name: 'Market growth rate', desc: 'Low: Stagnant | High: High-growth' },
      { id: 'MA3', name: 'Competition intensity', desc: 'Low: Intense competition | High: Weak/no competition' },
    ]
  },
  {
    id: 'LMS', name: 'Leverages Marketing Strengths', weight: 1.4, subFactors: [
      { id: 'LMS1', name: 'Fit with distribution channels', desc: 'Low: New channels needed | High: Uses existing' },
      { id: 'LMS2', name: 'Alignment with sales force', desc: 'Low: No leverage | High: Strong leverage' },
      { id: 'LMS3', name: 'Marketing strategy compatibility', desc: 'Low: Contradicts | High: Aligns perfectly' },
    ]
  },
  {
    id: 'LTS', name: 'Leverages Technology Strengths', weight: 1.4, subFactors: [
      { id: 'LTS1', name: 'Manufacturing compatibility', desc: 'Low: New facilities | High: Uses existing' },
      { id: 'LTS2', name: 'R&D resource fit', desc: 'Low: New skills | High: Leverages existing' },
      { id: 'LTS3', name: 'Technology alignment', desc: 'Low: Unfamiliar tech | High: Deep expertise' },
    ]
  },
  {
    id: 'CNL', name: 'Customer Need Level', weight: 1.4, subFactors: [
      { id: 'CNL1', name: 'Problem urgency', desc: 'Low: Minor inconvenience | High: Must-have solution' },
      { id: 'CNL2', name: 'Need clarity', desc: 'Low: Vague | High: Clear, well-understood' },
      { id: 'CNL3', name: 'Customer base size', desc: 'Low: Few customers | High: Broad base' },
    ]
  },
  {
    id: 'TF', name: 'Technical Feasibility', weight: 0.8, subFactors: [
      { id: 'TF1', name: 'Technical gap size', desc: 'Low: Major invention | High: Incremental change' },
      { id: 'TF2', name: 'Technical hurdles', desc: 'Low: Many, unknown | High: Few, understood' },
      { id: 'TF3', name: 'Resource availability', desc: 'Low: None | High: Readily available' },
    ]
  },
  {
    id: 'EF', name: 'Environmental Factors', weight: 0.4, subFactors: [
      { id: 'EF1', name: 'Regulatory hurdles', desc: 'Low: Many, complex | High: Few, simple' },
      { id: 'EF2', name: 'Approval time/cost', desc: 'Low: Long, expensive | High: Quick, cheap' },
    ]
  },
];

export const SUB_WEIGHTS: Record<string, number[]> = {
  PA: [4, 3, 3], MA: [3.5, 3.5, 3], LMS: [4, 3, 3],
  LTS: [4, 3, 3], CNL: [4, 3, 3], TF: [4, 3, 3], EF: [5, 5],
};

export const DEBATE_ZONE_THRESHOLD = 1.5;

// Ps linear regression constants (from AI-PRISM src/utils.ts)
export const PS_REGRESSION_SLOPE = 1.29;
export const PS_REGRESSION_INTERCEPT = 27.61;

// Zod schemas
export const RaterSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(['human', 'ai-generated']).default('human'), // ADR-015
  scores: z.record(z.string(), z.number().min(0).max(10)),
});

export const CashFlowSchema = z.object({
  id: z.string(),
  year: z.number(),
  value: z.number(),
});

export const FinancialsSchema = z.object({
  developmentCost: z.number(),
  commercializationCost: z.number(),
  discountRate: z.number(),
  cashFlows: z.array(CashFlowSchema),
});

export const CalculationsSchema = z.object({
  mainScores: z.record(z.string(), z.number()),
  totalScore: z.number(),
  ps: z.number(),
  pv: z.number(),
  ecv: z.number(),
});

export const ScenarioSchema = z.object({
  scenarioId: z.string(),
  name: z.string(),
  evaluationMode: z.enum(['individual', 'group']),
  raters: z.array(RaterSchema),
  financials: FinancialsSchema,
  calculations: CalculationsSchema,
});

export const PrismEvaluationSchema = z.object({
  id: z.string(),
  evaluationDate: z.string(),
  triggeredBy: z.enum(['gate-review', 'idea-triage', 'portfolio-rank']),
  scenarios: z.array(ScenarioSchema),
  activeScenarioId: z.string(),
});

export type Rater = z.infer<typeof RaterSchema>;
export type CashFlow = z.infer<typeof CashFlowSchema>;
export type Financials = z.infer<typeof FinancialsSchema>;
export type Calculations = z.infer<typeof CalculationsSchema>;
export type Scenario = z.infer<typeof ScenarioSchema>;
export type PrismEvaluation = z.infer<typeof PrismEvaluationSchema>;
```

**Step 3: Create `types/stage-template.ts`**

```typescript
import { z } from 'zod';

export const StageDefinitionSchema = z.object({
  id: z.string(),
  name: z.string(),
  order: z.number(),
  color: z.string(),
  gateRequired: z.boolean(),
});

export const StageTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  stages: z.array(StageDefinitionSchema),
  isBuiltIn: z.boolean(),
});

export type StageDefinition = z.infer<typeof StageDefinitionSchema>;
export type StageTemplate = z.infer<typeof StageTemplateSchema>;

// Built-in templates (ADR-003)
export const BUILT_IN_TEMPLATES: StageTemplate[] = [
  {
    id: 'pic-default',
    name: 'PIC Default',
    description: 'Standard innovation pipeline for PIC portfolio projects',
    isBuiltIn: true,
    stages: [
      { id: 'ideation', name: 'Ideation', order: 0, color: '#8b5cf6', gateRequired: false },
      { id: 'feasibility', name: 'Feasibility', order: 1, color: '#3b82f6', gateRequired: true },
      { id: 'development', name: 'Development', order: 2, color: '#06b6d4', gateRequired: true },
      { id: 'execution', name: 'Execution', order: 3, color: '#10b981', gateRequired: true },
      { id: 'commercialization', name: 'Commercialization', order: 4, color: '#f59e0b', gateRequired: true },
      { id: 'completed', name: 'Completed', order: 5, color: '#6b7280', gateRequired: false },
      { id: 'on-hold', name: 'On-Hold', order: 6, color: '#ef4444', gateRequired: false },
    ],
  },
  {
    id: 'grant-lifecycle',
    name: 'Grant Lifecycle',
    description: 'Federal/state grant management lifecycle',
    isBuiltIn: true,
    stages: [
      { id: 'pre-award', name: 'Pre-Award', order: 0, color: '#8b5cf6', gateRequired: false },
      { id: 'award-active', name: 'Award Active', order: 1, color: '#3b82f6', gateRequired: true },
      { id: 'execution', name: 'Execution', order: 2, color: '#10b981', gateRequired: false },
      { id: 'reporting', name: 'Reporting', order: 3, color: '#f59e0b', gateRequired: true },
      { id: 'closeout', name: 'Closeout', order: 4, color: '#6b7280', gateRequired: true },
    ],
  },
  {
    id: 'startup-accelerator',
    name: 'Startup/Accelerator',
    description: 'Synthe6 and startup accelerator progression',
    isBuiltIn: true,
    stages: [
      { id: 'application', name: 'Application', order: 0, color: '#8b5cf6', gateRequired: false },
      { id: 'cohort', name: 'Cohort', order: 1, color: '#3b82f6', gateRequired: true },
      { id: 'pilot', name: 'Pilot', order: 2, color: '#06b6d4', gateRequired: true },
      { id: 'scale', name: 'Scale', order: 3, color: '#10b981', gateRequired: true },
      { id: 'graduate', name: 'Graduate', order: 4, color: '#6b7280', gateRequired: false },
    ],
  },
];
```

**Step 4: Create `types/idea.ts`**

```typescript
import { z } from 'zod';
import { PrismEvaluationSchema } from './prism';

export const IdeaSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  submittedBy: z.string(),
  nominatedBy: z.object({
    name: z.string(),
    organization: z.string().optional(),
    role: z.string().optional(),
  }).optional(),
  source: z.enum(['internal', 'partner', 'advisory-council', 'community', 'accelerator']),
  timestamp: z.string(),
  status: z.enum(['submitted', 'under-review', 'promoted', 'declined']),
  evaluation: PrismEvaluationSchema.optional(),
  declineReason: z.string().optional(),
});

export type Idea = z.infer<typeof IdeaSchema>;
```

**Step 5: Create `types/portfolio.ts`**

```typescript
import { z } from 'zod';
import { StageTemplateSchema } from './stage-template';

export const PartnerHealthSchema = z.object({
  computed: z.enum(['green', 'yellow', 'red']),
  override: z.object({
    status: z.enum(['green', 'yellow', 'red']),
    note: z.string(),
    setBy: z.string(),
    setAt: z.string(),
  }).optional(),
});

export const PartnerSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(['cornerstone', 'investing', 'research', 'community']),
  logoUrl: z.string().optional(),
  projects: z.array(z.string()),
  health: PartnerHealthSchema.optional(),
});

export const FundingSourceSchema = z.object({
  id: z.string(),
  name: z.string(),
  source: z.string(),
  totalAmount: z.number(),
  matchAmount: z.number().optional(),
  status: z.string(),
  awardDate: z.string().optional(),
});

export const GovernanceLeaderSchema = z.object({
  name: z.string(),
  title: z.string(),
  org: z.string(),
});

export const GovernanceStructureSchema = z.object({
  leadershipCommittee: z.object({
    established: z.string(),
    coChairs: z.array(GovernanceLeaderSchema),
    viceChair: GovernanceLeaderSchema.optional(),
  }),
  advisoryCouncil: z.object({
    established: z.string(),
    memberCount: z.number(),
  }),
  operationalStaff: z.array(z.object({
    name: z.string(),
    title: z.string(),
  })),
});

export const PerformanceTargetsSchema = z.object({
  deadline: z.string(),
  metrics: z.record(z.string(), z.number()),
});

export const QuarterlySnapshotSchema = z.object({
  quarter: z.string(),
  label: z.string(),
  totalFunding: z.number(),
  activeProjects: z.number(),
  synthe6Startups: z.number(),
});

export const TimelineMilestoneSchema = z.object({
  date: z.string(),
  label: z.string(),
  status: z.enum(['complete', 'in-progress', 'planned']),
  category: z.string(),
});

export const InfrastructureItemSchema = z.object({
  projectId: z.string(),
  projectName: z.string(),
  location: z.string(),
  fundingAmount: z.number(),
  status: z.string(),
  constructionStart: z.string().optional(),
  operationsStart: z.string().optional(),
  specs: z.record(z.string(), z.any()).optional(),
  manager: z.string().optional(),
});

export const InvestingPartnerSchema = z.object({
  name: z.string(),
  url: z.string().optional(),
  logo: z.string().optional(),
});

export const RiskRegisterEntrySchema = z.object({
  id: z.string(),
  description: z.string(),
  likelihood: z.number().min(1).max(5),
  impact: z.number().min(1).max(5),
  category: z.string(),
  mitigation: z.string(),
  owner: z.string(),
  status: z.string(),
});

// ADR-014: Multi-source funding (Phase 2 UI, but type defined now)
export const FundingAllocationSchema = z.object({
  sourceId: z.string(),        // references PortfolioConfig.fundingSources[].id
  amount: z.number(),
  percentage: z.number().optional(),
  notes: z.string().optional(),
});

export const PortfolioConfigSchema = z.object({
  fundingSources: z.array(FundingSourceSchema),
  governanceStructure: GovernanceStructureSchema,
  performanceTargets: PerformanceTargetsSchema,
  quarterlySnapshots: z.array(QuarterlySnapshotSchema),
  partnerEcosystem: z.array(PartnerSchema),
  investingPartners: z.array(InvestingPartnerSchema),
  timelineMilestones: z.array(TimelineMilestoneSchema),
  infrastructure: z.array(InfrastructureItemSchema),
  riskRegister: z.array(RiskRegisterEntrySchema),
  stageTemplates: z.array(StageTemplateSchema),
});

export type PartnerHealth = z.infer<typeof PartnerHealthSchema>;
export type Partner = z.infer<typeof PartnerSchema>;
export type FundingSource = z.infer<typeof FundingSourceSchema>;
export type GovernanceStructure = z.infer<typeof GovernanceStructureSchema>;
export type PerformanceTargets = z.infer<typeof PerformanceTargetsSchema>;
export type QuarterlySnapshot = z.infer<typeof QuarterlySnapshotSchema>;
export type TimelineMilestone = z.infer<typeof TimelineMilestoneSchema>;
export type InfrastructureItem = z.infer<typeof InfrastructureItemSchema>;
export type InvestingPartner = z.infer<typeof InvestingPartnerSchema>;
export type RiskRegisterEntry = z.infer<typeof RiskRegisterEntrySchema>;
export type FundingAllocation = z.infer<typeof FundingAllocationSchema>;
export type PortfolioConfig = z.infer<typeof PortfolioConfigSchema>;
```

**Step 6: Create `types/index.ts`**

```typescript
export * from './project';
export * from './prism';
export * from './stage-template';
export * from './idea';
export * from './portfolio';
```

**Step 7: Verify types compile**

```bash
npx tsc --noEmit
```

Expected: Zero errors.

**Step 8: Commit**

```bash
git add types/
git commit -m "feat: unified type system with Zod schemas — Project, PRISM, StageTemplate, Idea, PortfolioConfig"
```

---

## Task 3: Repository Abstraction + localStorage Implementation

**Files:**
- Create: `repo/types.ts`
- Create: `repo/local-storage.ts`
- Create: `repo/index.ts`

**Context:** The repository pattern from `docs/architecture/persistence.md`. Components call `repo.projects.list()` — same interface whether backed by localStorage or Turso.

**Step 1: Create `repo/types.ts`**

```typescript
import { Project, Risk } from '@/types/project';
import { Idea } from '@/types/idea';
import { PortfolioConfig } from '@/types/portfolio';

export interface Repository {
  projects: {
    list(): Promise<Project[]>;
    get(id: string): Promise<Project | null>;
    create(project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>): Promise<Project>;
    update(id: string, patch: Partial<Project>): Promise<Project>;
    delete(id: string): Promise<void>;
  };
  ideas: {
    list(): Promise<Idea[]>;
    create(idea: Omit<Idea, 'id' | 'timestamp'>): Promise<Idea>;
    update(id: string, patch: Partial<Idea>): Promise<Idea>;
    delete(id: string): Promise<void>;
  };
  portfolioConfig: {
    get(): Promise<PortfolioConfig>;
    update(patch: Partial<PortfolioConfig>): Promise<PortfolioConfig>;
  };
}
```

**Step 2: Create `repo/local-storage.ts`**

```typescript
import { Repository } from './types';
import { Project, ProjectSchema } from '@/types/project';
import { Idea, IdeaSchema } from '@/types/idea';
import { PortfolioConfig, PortfolioConfigSchema } from '@/types/portfolio';
import { z } from 'zod';

const KEYS = {
  projects: 'pic-ios-projects',
  ideas: 'pic-ios-ideas',
  portfolioConfig: 'pic-ios-portfolio-config',
} as const;

function readFromStorage<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const result = schema.safeParse(parsed);
    if (result.success) return result.data;
    console.warn(`Validation failed for ${key}, using fallback:`, result.error.issues);
    return fallback;
  } catch (e) {
    console.warn(`Failed to read ${key} from localStorage:`, e);
    return fallback;
  }
}

function writeToStorage<T>(key: string, data: T, schema: z.ZodType<T>): void {
  if (typeof window === 'undefined') return;
  // Validate before write — prevents corrupt data from being persisted
  const result = schema.safeParse(data);
  if (!result.success) {
    console.error(`Validation failed on write for ${key}:`, result.error.issues);
    throw new Error(`Cannot write invalid data to ${key}`);
  }
  try {
    localStorage.setItem(key, JSON.stringify(result.data));
  } catch (e) {
    console.error(`Failed to write ${key} to localStorage:`, e);
    throw e; // Re-throw so store actions can catch (e.g., quota exceeded)
  }
}

export function createLocalStorageRepo(seedData: {
  projects: Project[];
  ideas: Idea[];
  portfolioConfig: PortfolioConfig;
}): Repository {
  // In-memory cache — avoids re-parsing JSON + Zod validation on every mutation.
  // Invalidated on write. Only re-reads from localStorage on initial list() call.
  const cache: { projects?: Project[]; ideas?: Idea[]; portfolioConfig?: PortfolioConfig } = {};

  const projectsSchema = z.array(ProjectSchema);
  const ideasSchema = z.array(IdeaSchema);

  return {
    projects: {
      async list() {
        if (cache.projects) return cache.projects;
        cache.projects = readFromStorage(KEYS.projects, projectsSchema, seedData.projects);
        return cache.projects;
      },
      async get(id) {
        const projects = await this.list();
        return projects.find(p => p.id === id) ?? null;
      },
      async create(input) {
        const project: Project = {
          ...input,
          id: crypto.randomUUID(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        } as Project;
        const projects = await this.list();
        projects.push(project);
        writeToStorage(KEYS.projects, projects, projectsSchema);
        cache.projects = projects;
        return project;
      },
      async update(id, patch) {
        const projects = await this.list();
        const idx = projects.findIndex(p => p.id === id);
        if (idx === -1) throw new Error(`Project ${id} not found`);
        projects[idx] = { ...projects[idx], ...patch, updatedAt: new Date().toISOString() };
        writeToStorage(KEYS.projects, projects, projectsSchema);
        cache.projects = projects;
        return projects[idx];
      },
      async delete(id) {
        const projects = await this.list();
        const filtered = projects.filter(p => p.id !== id);
        writeToStorage(KEYS.projects, filtered, projectsSchema);
        cache.projects = filtered;
      },
    },
    ideas: {
      async list() {
        if (cache.ideas) return cache.ideas;
        cache.ideas = readFromStorage(KEYS.ideas, ideasSchema, seedData.ideas);
        return cache.ideas;
      },
      async create(input) {
        const idea: Idea = {
          ...input,
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
        } as Idea;
        const ideas = await this.list();
        ideas.push(idea);
        writeToStorage(KEYS.ideas, ideas, ideasSchema);
        cache.ideas = ideas;
        return idea;
      },
      async update(id, patch) {
        const ideas = await this.list();
        const idx = ideas.findIndex(i => i.id === id);
        if (idx === -1) throw new Error(`Idea ${id} not found`);
        ideas[idx] = { ...ideas[idx], ...patch };
        writeToStorage(KEYS.ideas, ideas, ideasSchema);
        cache.ideas = ideas;
        return ideas[idx];
      },
      async delete(id) {
        const ideas = await this.list();
        const filtered = ideas.filter(i => i.id !== id);
        writeToStorage(KEYS.ideas, filtered, ideasSchema);
        cache.ideas = filtered;
      },
    },
    portfolioConfig: {
      async get() {
        if (cache.portfolioConfig) return cache.portfolioConfig;
        cache.portfolioConfig = readFromStorage(KEYS.portfolioConfig, PortfolioConfigSchema, seedData.portfolioConfig);
        return cache.portfolioConfig;
      },
      async update(patch) {
        const config = await this.get();
        const updated = { ...config, ...patch };
        writeToStorage(KEYS.portfolioConfig, updated, PortfolioConfigSchema);
        cache.portfolioConfig = updated;
        return updated;
      },
    },
  };
}
```

**Step 3: Create `repo/index.ts`**

```typescript
export { createLocalStorageRepo } from './local-storage';
export type { Repository } from './types';
```

**Step 4: Verify build**

```bash
npm run build
```

**Step 5: Commit**

```bash
git add repo/
git commit -m "feat: repository abstraction with localStorage implementation"
```

---

## Task 4: Seed Data Transformer

**Files:**
- Create: `data/seed-projects.ts`
- Create: `data/seed-portfolio-config.ts`
- Create: `data/seed.ts`

**Context:** Transform PIC's `PORTFOLIO_DATA` from `pic-portfolio-dashboard/src/data.ts` into our unified types. The seed data includes 18 real GAC projects (5 Tech Hub + 7 Innovation Round 2 + 6 Round 1 placeholders), funding sources, governance, partners, risks, timeline, and infrastructure.

**Step 1: Create `data/seed-projects.ts`**

Transform the three project arrays (techHubProjects, innovationProjects, synthe6Startups as a cross-reference) into `Project[]`. Map `stageGate` strings to stage IDs from the PIC Default template.

```typescript
import { Project } from '@/types/project';

// Stage gate mapping from PIC source data to PIC Default template stage IDs
const STAGE_MAP: Record<string, string> = {
  'research': 'ideation',
  'ideation': 'ideation',
  'feasibility': 'feasibility',
  'development': 'development',
  'execution': 'execution',
  'commercialization': 'commercialization',
  'completed': 'completed',
  'on-hold': 'on-hold',
  'accelerator': 'ideation',
  'unknown': 'ideation',
};

function makeProject(raw: {
  projectId: string;
  projectName: string;
  partnerName: string;
  fundingAmount?: number;
  tier?: string;
  status: string;
  stageGate?: string;
  sector: string;
  description?: string;
  fundingSource?: string;
}): Project {
  return {
    id: raw.projectId,
    name: raw.projectName,
    description: raw.description ?? '',
    stageTemplateId: 'pic-default',
    stageId: STAGE_MAP[raw.stageGate ?? 'unknown'] ?? 'ideation',
    gateStatus: 'idle',
    projectType: 'full',
    priority: 'medium',
    status: 'active',
    sector: raw.sector,
    fundingSource: raw.fundingSource,
    fundingAmount: raw.fundingAmount,
    tier: raw.tier,
    partnerName: raw.partnerName,
    teamMembers: [],
    stakeholders: [],
    tasks: [],
    milestones: [],
    deliverables: [],
    risks: [],
    revenueProjections: [],
    evaluations: [],
    auditLog: [{ timestamp: new Date().toISOString(), user: 'System', change: 'Project seeded from GAC portfolio data.' }],
    comments: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export const seedProjects: Project[] = [
  // Tech Hub Projects (EDA Tech Hub Phase 2)
  makeProject({ projectId: 'TH-001', projectName: 'End-of-Life Tire Recycling', partnerName: 'Full Circle Technologies / Goodyear', fundingAmount: 5600000, tier: 'Established-company', status: 'active', stageGate: 'execution', sector: 'mobility', description: 'Commercializing tire recycling technology for circular economy', fundingSource: 'EDA Tech Hub Phase 2' }),
  makeProject({ projectId: 'TH-002', projectName: 'Sustainable Polymer Composites', partnerName: 'Huntsman International', fundingAmount: 6700000, tier: 'Established-company', status: 'active', stageGate: 'execution', sector: 'industrial-materials', description: 'Liquid phase mixing development for sustainable composites', fundingSource: 'EDA Tech Hub Phase 2' }),
  makeProject({ projectId: 'TH-003', projectName: 'Bio-based Butadiene', partnerName: 'BioVerde', fundingAmount: 12300000, tier: 'Startup/Synthe6', status: 'active', stageGate: 'execution', sector: 'energy', description: 'Manufacturing sustainable synthetic rubber from methane feedstocks', fundingSource: 'EDA Tech Hub Phase 2' }),
  makeProject({ projectId: 'TH-004', projectName: 'Carbon Nanotube Composites', partnerName: 'Goodyear / Bridgestone', fundingAmount: 10400000, tier: 'Established-company', status: 'active', stageGate: 'execution', sector: 'mobility', description: 'Advanced polymer formulations with carbon nanotube reinforcement', fundingSource: 'EDA Tech Hub Phase 2' }),
  makeProject({ projectId: 'TH-005', projectName: 'Safer Tire & Plastic Antidegradants', partnerName: 'Flexsys', fundingAmount: 11400000, tier: 'Established-company', status: 'active', stageGate: 'execution', sector: 'mobility', description: "Developing world's first viable alternative to 6PPD antidegradant", fundingSource: 'EDA Tech Hub Phase 2' }),

  // Innovation Projects Round 2 (Ohio Innovation Hubs)
  makeProject({ projectId: 'IP-R2-001', projectName: 'Bio-Aerogel Wound Dressing', partnerName: 'Auxilium Health', tier: 'Startup/Synthe6', status: 'active', stageGate: 'development', sector: 'healthcare', description: 'Bio-based aerogel wound dressing platform with infection detection', fundingSource: 'Ohio Innovation Hubs Program' }),
  makeProject({ projectId: 'IP-R2-002', projectName: 'Advanced Plastics Processing', partnerName: 'Case Western Reserve University', tier: 'University-linked', status: 'active', stageGate: 'research', sector: 'industrial-materials', description: 'Advanced plastics processing for lightweight composites and packaging', fundingSource: 'Ohio Innovation Hubs Program' }),
  makeProject({ projectId: 'IP-R2-003', projectName: 'Biodegradable Nanolayered Films', partnerName: 'Peak Nano', tier: 'Established-company', status: 'active', stageGate: 'development', sector: 'industrial-materials', description: 'Biodegradable multilayer nanolayered polymer films for packaging', fundingSource: 'Ohio Innovation Hubs Program' }),
  makeProject({ projectId: 'IP-R2-004', projectName: 'Plastic-to-Fuel Conversion', partnerName: 'PolyKinetix', tier: 'Startup/Synthe6', status: 'active', stageGate: 'development', sector: 'energy', description: 'Portable system converting mixed plastics and tires into usable fuels', fundingSource: 'Ohio Innovation Hubs Program' }),
  makeProject({ projectId: 'IP-R2-005', projectName: 'Green DCPD Production', partnerName: 'Promerus', tier: 'Established-company', status: 'active', stageGate: 'development', sector: 'industrial-materials', description: 'Scaling green dicyclopentadiene production from renewable biomass', fundingSource: 'Ohio Innovation Hubs Program' }),
  makeProject({ projectId: 'IP-R2-006', projectName: 'Recyclable PE Film Additives', partnerName: 'Synthomer', tier: 'Synthomer-linked', status: 'active', stageGate: 'development', sector: 'industrial-materials', description: 'Recyclable polyethylene film additive technology', fundingSource: 'Ohio Innovation Hubs Program' }),
  makeProject({ projectId: 'IP-R2-007', projectName: 'CO2-Polymer Production Platform', partnerName: 'University of Akron', tier: 'University-linked', status: 'active', stageGate: 'research', sector: 'energy', description: 'Carbon dioxide and butadiene polymer production platform', fundingSource: 'Ohio Innovation Hubs Program' }),

  // Round 1 Projects (placeholders — data not yet verified)
  makeProject({ projectId: 'IP-R1-001', projectName: 'Round 1 Project 1', partnerName: '[NEEDS VERIFICATION]', tier: 'unknown', status: 'active', stageGate: 'unknown', sector: 'unknown', fundingSource: 'Ohio Innovation Hubs Program' }),
  makeProject({ projectId: 'IP-R1-002', projectName: 'Round 1 Project 2', partnerName: '[NEEDS VERIFICATION]', tier: 'unknown', status: 'active', stageGate: 'unknown', sector: 'unknown', fundingSource: 'Ohio Innovation Hubs Program' }),
  makeProject({ projectId: 'IP-R1-003', projectName: 'Round 1 Project 3', partnerName: '[NEEDS VERIFICATION]', tier: 'unknown', status: 'active', stageGate: 'unknown', sector: 'unknown', fundingSource: 'Ohio Innovation Hubs Program' }),
  makeProject({ projectId: 'IP-R1-004', projectName: 'Round 1 Project 4', partnerName: '[NEEDS VERIFICATION]', tier: 'unknown', status: 'active', stageGate: 'unknown', sector: 'unknown', fundingSource: 'Ohio Innovation Hubs Program' }),
  makeProject({ projectId: 'IP-R1-005', projectName: 'Round 1 Project 5', partnerName: '[NEEDS VERIFICATION]', tier: 'unknown', status: 'active', stageGate: 'unknown', sector: 'unknown', fundingSource: 'Ohio Innovation Hubs Program' }),
  makeProject({ projectId: 'IP-R1-006', projectName: 'Round 1 Project 6', partnerName: '[NEEDS VERIFICATION]', tier: 'unknown', status: 'active', stageGate: 'unknown', sector: 'unknown', fundingSource: 'Ohio Innovation Hubs Program' }),
];
```

**Step 2: Create `data/seed-portfolio-config.ts`**

Port the full PortfolioConfig from PIC's `PORTFOLIO_DATA`. Include governance, funding sources, partners, risks, timeline, infrastructure, investing partners, quarterly snapshots, and the built-in stage templates.

This file should contain a `seedPortfolioConfig: PortfolioConfig` export with all the PIC data mapped to our types. Copy the governance structure, risk register, timeline milestones, infrastructure specs, partner ecosystem, investing partners, performance targets, and quarterly snapshots directly from PIC's `data.ts`.

**Step 3: Create `data/seed.ts`**

```typescript
import { seedProjects } from './seed-projects';
import { seedPortfolioConfig } from './seed-portfolio-config';
import type { Idea } from '@/types/idea';

export const seedIdeas: Idea[] = [];

export const SEED_DATA = {
  projects: seedProjects,
  ideas: seedIdeas,
  portfolioConfig: seedPortfolioConfig,
} as const;
```

**Step 4: Verify build**

```bash
npm run build
```

**Step 5: Commit**

```bash
git add data/
git commit -m "feat: seed data transformer — 18 GAC projects + portfolio config from PIC source"
```

---

## Task 5: Zustand Store

**Files:**
- Create: `store/project-slice.ts`
- Create: `store/portfolio-slice.ts`
- Create: `store/prism-slice.ts`
- Create: `store/ideas-slice.ts`
- Create: `store/filter-slice.ts`
- Create: `store/index.ts`

**Context:** Zustand with Immer for client-side state. Store hydrates from the repository on mount. The AI-PRISM source app at `~/dyad-apps/AI-PRISM/src/store/useProjectStore.ts` shows the pattern — Zustand + Immer `produce()`.

**Architecture note:** The `Repository` instance is a **module-level singleton** — NOT stored in Zustand state (it contains async functions and is not serializable). Store slices access it via `getRepo()`.

**Circular import note:** Slices use `import type { AppStore } from './index'` — the `type` keyword ensures this is erased at compile time and creates no runtime circular dependency. Zustand's recommended pattern for cross-slice awareness.

**Step 1: Create `store/repo-ref.ts`**

```typescript
import { Repository } from '@/repo/types';

let _repo: Repository | null = null;

export function setRepo(repo: Repository) {
  if (_repo) {
    // HMR or duplicate mount — warn but allow (idempotent)
    console.warn('[repo-ref] setRepo called again — likely HMR. Replacing instance.');
  }
  _repo = repo;
}
export function getRepo(): Repository {
  if (!_repo) throw new Error('Repository not initialized. Ensure StoreProvider has mounted.');
  return _repo;
}
```

**Step 2: Create `store/project-slice.ts`**

**Error handling pattern:** All async store actions must use try/catch. On error, show a toast notification via `sonner` and do NOT update the store (prevents UI/storage divergence). The pattern is the same for all slices — wrap the repo call + state update, catch and toast.

```typescript
import { StateCreator } from 'zustand';
import { produce } from 'immer';
import { toast } from 'sonner';
import { Project } from '@/types/project';
import { getRepo } from './repo-ref';
import type { AppStore } from './index';

export interface ProjectSlice {
  projects: Project[];
  loadProjects: () => Promise<void>;
  addProject: (project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateProject: (id: string, patch: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  advanceStage: (id: string, newStageId: string) => Promise<void>;
  toggleGateStatus: (id: string) => Promise<void>;
}

// Fourth generic = full AppStore so slices can read cross-slice state via get()
export const createProjectSlice: StateCreator<AppStore, [], [], ProjectSlice> = (set) => ({
  projects: [],

  loadProjects: async () => {
    try {
      const projects = await getRepo().projects.list();
      set({ projects });
    } catch (e) {
      console.error('Failed to load projects:', e);
      toast.error('Failed to load projects');
    }
  },

  addProject: async (input) => {
    try {
      const project = await getRepo().projects.create(input);
      set(produce((state: ProjectSlice) => { state.projects.push(project); }));
    } catch (e) {
      console.error('Failed to add project:', e);
      toast.error('Failed to add project');
    }
  },

  updateProject: async (id, patch) => {
    try {
      const updated = await getRepo().projects.update(id, patch);
      set(produce((state: ProjectSlice) => {
        const idx = state.projects.findIndex(p => p.id === id);
        if (idx !== -1) state.projects[idx] = updated;
      }));
    } catch (e) {
      console.error('Failed to update project:', e);
      toast.error('Failed to save changes');
    }
  },

  deleteProject: async (id) => {
    try {
      await getRepo().projects.delete(id);
      set(produce((state: ProjectSlice) => {
        state.projects = state.projects.filter(p => p.id !== id);
      }));
    } catch (e) {
      console.error('Failed to delete project:', e);
      toast.error('Failed to delete project');
    }
  },

  advanceStage: async (id, newStageId) => {
    try {
      const repo = getRepo();
      const project = await repo.projects.get(id);
      if (!project) return;
      const logEntry = { timestamp: new Date().toISOString(), user: 'Director', change: `Stage: ${project.stageId} → ${newStageId}` };
      const updated = await repo.projects.update(id, {
        stageId: newStageId,
        gateStatus: 'idle',
        auditLog: [...project.auditLog, logEntry],
      });
      set(produce((state: ProjectSlice) => {
        const idx = state.projects.findIndex(p => p.id === id);
        if (idx !== -1) state.projects[idx] = updated;
      }));
    } catch (e) {
      console.error('Failed to advance stage:', e);
      toast.error('Failed to advance stage');
    }
  },

  toggleGateStatus: async (id) => {
    try {
      const repo = getRepo();
      const project = await repo.projects.get(id);
      if (!project) return;
      const newStatus = project.gateStatus === 'idle' ? 'in-review' : 'idle';
      const updated = await repo.projects.update(id, { gateStatus: newStatus });
      set(produce((state: ProjectSlice) => {
        const idx = state.projects.findIndex(p => p.id === id);
        if (idx !== -1) state.projects[idx] = updated;
      }));
    } catch (e) {
      console.error('Failed to toggle gate status:', e);
      toast.error('Failed to update gate status');
    }
  },
});
```

**Step 3: Create `store/portfolio-slice.ts`**

```typescript
import { StateCreator } from 'zustand';
import { toast } from 'sonner';
import { PortfolioConfig } from '@/types/portfolio';
import { getRepo } from './repo-ref';
import type { AppStore } from './index';

export interface PortfolioSlice {
  portfolioConfig: PortfolioConfig | null;
  loadPortfolioConfig: () => Promise<void>;
  updatePortfolioConfig: (patch: Partial<PortfolioConfig>) => Promise<void>;
}

export const createPortfolioSlice: StateCreator<AppStore, [], [], PortfolioSlice> = (set) => ({
  portfolioConfig: null,

  loadPortfolioConfig: async () => {
    try {
      const config = await getRepo().portfolioConfig.get();
      set({ portfolioConfig: config });
    } catch (e) {
      console.error('Failed to load portfolio config:', e);
      toast.error('Failed to load portfolio configuration');
    }
  },

  updatePortfolioConfig: async (patch) => {
    try {
      const updated = await getRepo().portfolioConfig.update(patch);
      set({ portfolioConfig: updated });
    } catch (e) {
      console.error('Failed to update portfolio config:', e);
      toast.error('Failed to save portfolio changes');
    }
  },
});
```

**Step 4: Create `store/ideas-slice.ts`**

```typescript
import { StateCreator } from 'zustand';
import { produce } from 'immer';
import { toast } from 'sonner';
import { Idea } from '@/types/idea';
import { getRepo } from './repo-ref';
import type { AppStore } from './index';

export interface IdeasSlice {
  ideas: Idea[];
  loadIdeas: () => Promise<void>;
  addIdea: (idea: Omit<Idea, 'id' | 'timestamp'>) => Promise<void>;
  updateIdea: (id: string, patch: Partial<Idea>) => Promise<void>;
  deleteIdea: (id: string) => Promise<void>;
}

export const createIdeasSlice: StateCreator<AppStore, [], [], IdeasSlice> = (set) => ({
  ideas: [],

  loadIdeas: async () => {
    try {
      const ideas = await getRepo().ideas.list();
      set({ ideas });
    } catch (e) {
      console.error('Failed to load ideas:', e);
      toast.error('Failed to load ideas');
    }
  },

  addIdea: async (input) => {
    try {
      const idea = await getRepo().ideas.create(input);
      set(produce((state: IdeasSlice) => { state.ideas.push(idea); }));
    } catch (e) {
      console.error('Failed to add idea:', e);
      toast.error('Failed to add idea');
    }
  },

  updateIdea: async (id, patch) => {
    try {
      const updated = await getRepo().ideas.update(id, patch);
      set(produce((state: IdeasSlice) => {
        const idx = state.ideas.findIndex(i => i.id === id);
        if (idx !== -1) state.ideas[idx] = updated;
      }));
    } catch (e) {
      console.error('Failed to update idea:', e);
      toast.error('Failed to save idea changes');
    }
  },

  deleteIdea: async (id) => {
    try {
      await getRepo().ideas.delete(id);
      set(produce((state: IdeasSlice) => {
        state.ideas = state.ideas.filter(i => i.id !== id);
      }));
    } catch (e) {
      console.error('Failed to delete idea:', e);
      toast.error('Failed to delete idea');
    }
  },
});
```

**Step 5: Create `store/prism-slice.ts`**

```typescript
import { StateCreator } from 'zustand';
import { produce } from 'immer';
import { PrismEvaluation, Scenario, Rater } from '@/types/prism';
import type { AppStore } from './index';

export interface PrismSlice {
  currentEvaluation: PrismEvaluation | null;
  startEvaluation: (eval_: PrismEvaluation) => void;
  clearEvaluation: () => void;
  addRater: (scenarioId: string, rater: Rater) => void;
  updateRaterScore: (scenarioId: string, raterId: string, subFactorId: string, score: number) => void;
}

export const createPrismSlice: StateCreator<AppStore, [], [], PrismSlice> = (set) => ({
  currentEvaluation: null,
  startEvaluation: (eval_) => set({ currentEvaluation: eval_ }),
  clearEvaluation: () => set({ currentEvaluation: null }),
  addRater: (scenarioId, rater) => set(produce((state: PrismSlice) => {
    if (!state.currentEvaluation) return;
    const scenario = state.currentEvaluation.scenarios.find(s => s.scenarioId === scenarioId);
    if (scenario) scenario.raters.push(rater);
  })),
  updateRaterScore: (scenarioId, raterId, subFactorId, score) => set(produce((state: PrismSlice) => {
    if (!state.currentEvaluation) return;
    const scenario = state.currentEvaluation.scenarios.find(s => s.scenarioId === scenarioId);
    if (!scenario) return;
    const rater = scenario.raters.find(r => r.id === raterId);
    if (rater) rater.scores[subFactorId] = score;
  })),
});
```

**Step 6: Create `store/filter-slice.ts`**

```typescript
import { StateCreator } from 'zustand';
import type { AppStore } from './index';

type FilterKeys = 'search' | 'stage' | 'sector' | 'priority' | 'fundingSource';

export interface FilterSlice {
  filters: Record<FilterKeys, string | null> & { search: string };
  sortField: string;
  sortDirection: 'asc' | 'desc';
  viewMode: 'kanban' | 'grid';
  setFilter: (key: FilterKeys, value: string | null) => void;
  setSort: (field: string, direction: 'asc' | 'desc') => void;
  setViewMode: (mode: 'kanban' | 'grid') => void;
  clearFilters: () => void;
}

const DEFAULT_FILTERS: FilterSlice['filters'] = { search: '', stage: null, sector: null, priority: null, fundingSource: null };

export const createFilterSlice: StateCreator<AppStore, [], [], FilterSlice> = (set) => ({
  filters: { ...DEFAULT_FILTERS },
  sortField: 'name',
  sortDirection: 'asc' as const,
  viewMode: 'grid' as const,
  setFilter: (key, value) => set((state) => ({ filters: { ...state.filters, [key]: value } })),
  setSort: (field, direction) => set({ sortField: field, sortDirection: direction }),
  setViewMode: (mode) => set({ viewMode: mode }),
  clearFilters: () => set({ filters: { ...DEFAULT_FILTERS } }),
});
```

**Step 7: Create `store/index.ts`**

```typescript
import { create } from 'zustand';
import { ProjectSlice, createProjectSlice } from './project-slice';
import { PortfolioSlice, createPortfolioSlice } from './portfolio-slice';
import { PrismSlice, createPrismSlice } from './prism-slice';
import { IdeasSlice, createIdeasSlice } from './ideas-slice';
import { FilterSlice, createFilterSlice } from './filter-slice';

export type AppStore = ProjectSlice & PortfolioSlice & PrismSlice & IdeasSlice & FilterSlice & {
  isHydrated: boolean;  // Set to true by StoreProvider after initial data load
};

export const useStore = create<AppStore>()(
  (...a) => ({
    ...createProjectSlice(...a),
    ...createPortfolioSlice(...a),
    ...createPrismSlice(...a),
    ...createIdeasSlice(...a),
    ...createFilterSlice(...a),
    isHydrated: false,
  })
);
```

**Step 2: Verify build**

```bash
npm run build
```

**Step 3: Commit**

```bash
git add store/
git commit -m "feat: Zustand store with 5 slices — projects, portfolio, PRISM, ideas, filters"
```

---

## Task 6: PRISM Calculation Engine

**Files:**
- Create: `lib/prism-calculations.ts`

**Context:** Port the ECV/PRISM calculation logic from AI-PRISM's `src/utils.ts`. This is pure math — no UI dependencies.

**Step 1: Create `lib/prism-calculations.ts`**

Port `calculateAllForScenario`, `standardDeviation`, `formatCurrency` from AI-PRISM. The ECV formula is:

```
ECV = (Ps/100) × PV - (devCost + commCost)
Ps = max(0, min(100, 1.29 × totalScore - 27.61))
PV = Σ(cashFlow[i] / (1 + rate)^year[i])
totalScore = Σ(mainScore[criterion] × weight[criterion])
mainScore[criterion] = weightedAvg(avgSubScores, subWeights)
```

```typescript
import { Scenario, Calculations, PRISM_CRITERIA, SUB_WEIGHTS, PS_REGRESSION_SLOPE, PS_REGRESSION_INTERCEPT } from '@/types/prism';

/**
 * Calculate all PRISM scores for a scenario.
 *
 * 1. For each criterion, compute mainScore = weightedAvg(avgSubScores, SUB_WEIGHTS[criterion])
 * 2. totalScore = Σ(mainScore[criterion] × weight[criterion])
 * 3. Ps = max(0, min(100, PS_REGRESSION_SLOPE × totalScore - PS_REGRESSION_INTERCEPT))
 * 4. PV = Σ(cashFlow[i].value / (1 + discountRate)^cashFlow[i].year)
 * 5. ECV = (Ps/100) × PV - (developmentCost + commercializationCost)
 *
 * Port directly from AI-PRISM src/utils.ts calculateAllForScenario.
 */
export function calculateAllForScenario(scenario: Scenario): Calculations {
  // ... port directly from AI-PRISM src/utils.ts calculateAllForScenario
}

export function standardDeviation(arr: number[]): number {
  // ... port from AI-PRISM src/utils.ts
}

export function formatCurrency(num: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', maximumFractionDigits: 0,
  }).format(num);
}
```

**Step 2: Verify build**

```bash
npm run build
```

**Step 3: Commit**

```bash
git add lib/prism-calculations.ts
git commit -m "feat: PRISM ECV calculation engine — port from AI-PRISM"
```

---

## Task 7: Clerk Auth Integration

**Files:**
- Create: `middleware.ts` (project root)
- Modify: `app/layout.tsx`
- Create: `app/sign-in/[[...sign-in]]/page.tsx`
- Create: `app/sign-up/[[...sign-up]]/page.tsx`
- Create: `lib/permissions.ts`

**Context:** Clerk auth with 3 roles per ADR-009. Role stored in `publicMetadata.role`. Phase 1 is Director-only but the permission system is built from day 1.

**Step 1: Install Clerk**

```bash
npm install @clerk/nextjs
```

**Step 2: Create middleware.ts**

```typescript
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

const isPublicRoute = createRouteMatcher([
  '/sign-in(.*)',
  '/sign-up(.*)',
]);

export default clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
```

**Step 3: Wrap layout with ClerkProvider + sign-out cleanup**

Modify `app/layout.tsx` to wrap with `<ClerkProvider>`. Add sign-out handler to clear localStorage:

```tsx
<ClerkProvider
  afterSignOutUrl="/sign-in"
  // Clear federal data from localStorage on sign-out (security requirement)
>
```

Also create a sign-out cleanup component:
```typescript
'use client';
import { useAuth } from '@clerk/nextjs';
import { useEffect, useRef } from 'react';

export function SignOutCleanup() {
  const { isSignedIn } = useAuth();
  const wasSignedIn = useRef(isSignedIn);
  useEffect(() => {
    if (wasSignedIn.current && !isSignedIn) {
      ['pic-ios-projects', 'pic-ios-ideas', 'pic-ios-portfolio-config', 'pic-ios-prism-session'].forEach(k => localStorage.removeItem(k));
    }
    wasSignedIn.current = isSignedIn;
  }, [isSignedIn]);
  return null;
}
```

Place `<SignOutCleanup />` inside the ClerkProvider in `app/layout.tsx`.

**Step 4: Create sign-in/sign-up pages**

Standard Clerk `<SignIn />` and `<SignUp />` components.

**Step 5: Create `lib/permissions.ts`**

```typescript
export type UserRole = 'director' | 'evaluator' | 'viewer';

export type Permission =
  | 'view:all'
  | 'edit:projects'
  | 'run:prism'
  | 'submit:ideas'
  | 'manage:ideas'
  | 'edit:portfolio-config'
  | 'export:reports'
  | 'manage:users'
  | 'manage:settings';

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  director: ['view:all', 'edit:projects', 'run:prism', 'submit:ideas', 'manage:ideas', 'edit:portfolio-config', 'export:reports', 'manage:users', 'manage:settings'],
  evaluator: ['view:all', 'run:prism', 'submit:ideas', 'export:reports'],
  viewer: ['view:all', 'submit:ideas', 'export:reports'],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function getUserRole(publicMetadata: Record<string, unknown>): UserRole {
  const role = publicMetadata?.role;
  if (role === 'director' || role === 'evaluator' || role === 'viewer') return role;
  return 'viewer'; // Least privilege — set role via Clerk Dashboard for each user
}
```

**Step 6: Create `lib/use-permission.ts`**

```typescript
'use client';

import { useUser } from '@clerk/nextjs';
import { getUserRole, hasPermission, Permission, UserRole } from './permissions';

export function usePermission(permission: Permission): boolean {
  const { user } = useUser();
  if (!user) return false;
  const role = getUserRole((user.publicMetadata ?? {}) as Record<string, unknown>);
  return hasPermission(role, permission);
}

export function useRole(): UserRole {
  const { user } = useUser();
  if (!user) return 'viewer';
  return getUserRole((user.publicMetadata ?? {}) as Record<string, unknown>);
}
```

**Step 6: Verify build**

```bash
npm run build
```

**Step 7: Commit**

```bash
git add middleware.ts app/sign-in app/sign-up lib/permissions.ts
git commit -m "feat: Clerk auth integration with role-based permissions"
```

---

## Task 8: App Shell — Sidebar, Header, Health Strip

**Files:**
- Create: `components/shared/Sidebar.tsx`
- Create: `components/shared/Header.tsx`
- Create: `components/shared/HealthStrip.tsx`
- Modify: `app/layout.tsx`

**Context:** Layout from `docs/architecture/navigation.md`. Sidebar is collapsible with primary (5 items) and secondary (4 items, Ideas has badge per ADR-016) nav sections. Health strip is sticky below header with clickable indicators. Port the health strip design from PIC's `src/components/HealthStrip.tsx`.

**Step 1: Create Sidebar**

Collapsible sidebar with two sections:
- **Primary:** Dashboard, Pipeline, Risk & Compliance, Governance, Partners
- **Secondary (Reference):** Timeline, Infrastructure, Funding Sources, Ideas (with badge)

Use `lucide-react` icons. Active route highlighted via `usePathname()`. Collapse to icons-only on mobile or when toggled.

**Step 2: Create Header**

App title ("PIC InnovationOS"), search placeholder, theme toggle (light/dark), Clerk `<UserButton />`.

**Step 3: Create HealthStrip**

Port from PIC Dashboard's `HealthStrip.tsx`. Five indicators:
- Funding: On Track ✓
- Portfolio: 18 active ✓
- Jobs: 0/2,400 ⚠
- Facility: Design phase ✓
- Data: 6 gaps ✕

Each clickable — navigates to relevant view. Use `✓/⚠/✕` icons (not color-only, per WCAG — ADR accessibility finding).

**Step 4: Wire into layout**

`app/layout.tsx` renders: ClerkProvider → body → Sidebar + main content area + HealthStrip.

**Step 5: Create route placeholder pages**

Create minimal placeholder pages for all routes so navigation works. **Each page must export metadata** for browser tab titles:

```typescript
// Example: app/dashboard/page.tsx
import { Metadata } from 'next';
export const metadata: Metadata = { title: 'Dashboard | PIC InnovationOS' };
export default function DashboardPage() { return <div>Dashboard coming in Phase 2</div>; }
```

Pages:
- `app/dashboard/page.tsx` — "Dashboard coming in Phase 2"
- `app/pipeline/page.tsx` — "Pipeline coming in Phase 2"
- `app/risk/page.tsx` — "Risk & Compliance coming in Phase 2"
- `app/governance/page.tsx` — "Governance coming in Phase 4"
- `app/partners/page.tsx` — "Partners coming in Phase 4"
- `app/(reference)/timeline/page.tsx` — "Timeline coming in Phase 4"
- `app/(reference)/infrastructure/page.tsx` — "Infrastructure coming in Phase 4"
- `app/(reference)/funding/page.tsx` — "Funding Sources coming in Phase 4"
- `app/ideas/page.tsx` — "Ideas coming in Phase 4"
- `app/settings/page.tsx` — "Settings" (Director-only route guard)
- `app/not-found.tsx` — Custom 404 page styled with app shell
- `app/error.tsx` — Custom error boundary (`'use client'`) styled with app shell

Update `app/page.tsx` to redirect to `/dashboard`.

**Note:** Reference routes use a route group `app/(reference)/` so they share a layout without adding `/reference` to the URL. Sidebar links point to `/timeline`, `/infrastructure`, `/funding` — matching `navigation.md` routes. The route group lets them share a secondary nav layout if needed later.

**Step 6: Verify build and run dev server**

```bash
npm run build
npm run dev
```

Visit http://localhost:3000. Should see sidebar, header, health strip. All nav links should work and show placeholder content.

**Step 7: Commit**

```bash
git add components/shared/ app/
git commit -m "feat: app shell — sidebar, header, health strip, route placeholders"
```

---

## Task 9: Settings Page Skeleton

**Files:**
- Create: `app/settings/page.tsx`
- Create: `components/settings/SettingsTabs.tsx`

**Context:** ADR-011 defines 6 tabs: Profile, Stage Templates, AI Provider, Users & Roles, Report Presets, Portfolio Config. Phase 1 builds the skeleton with Stage Templates functional (so the Pipeline can reference templates).

**Step 1: Create Settings page with tab layout**

Use shadcn/ui `<Tabs>` component. 6 tabs, each showing placeholder content except Stage Templates which renders the built-in templates from `types/stage-template.ts`.

Director-only: wrap with permission check using `getUserRole()`.

**Step 2: Stage Templates tab — functional**

Show the 3 built-in templates (PIC Default, Grant Lifecycle, Startup/Accelerator) in a list. Each shows name, description, stage count, and a visual stage flow (colored dots). Built-in templates show a lock icon. "Create Custom Template" button (placeholder for now).

**Step 3: Verify build**

```bash
npm run build
```

**Step 4: Commit**

```bash
git add app/settings/ components/settings/
git commit -m "feat: settings page skeleton with stage template viewer"
```

---

## Task 10: Store Hydration + Provider

**Files:**
- Create: `components/providers/StoreProvider.tsx`
- Modify: `app/layout.tsx`

**Context:** The store needs to hydrate from localStorage on mount. Create a provider that initializes the repository, loads seed data if needed, and hydrates the Zustand store.

**Step 1: Create StoreProvider**

```typescript
'use client';

import { useEffect, useState } from 'react';
import { useStore } from '@/store';
import { setRepo } from '@/store/repo-ref';
import { createLocalStorageRepo } from '@/repo';
import { SEED_DATA } from '@/data/seed';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // 1. Create and register repo as module-level singleton (NOT in Zustand state)
    const repo = createLocalStorageRepo(SEED_DATA);
    setRepo(repo);

    // 2. Hydrate store from repo
    async function hydrate() {
      const [projects, portfolioConfig, ideas] = await Promise.all([
        repo.projects.list(),
        repo.portfolioConfig.get(),
        repo.ideas.list(),
      ]);
      // Set data + isHydrated in one atomic setState so pages never see partial state
      useStore.setState({ projects, portfolioConfig, ideas, isHydrated: true });
    }

    hydrate();
  }, []);

  // Render children immediately — shell (Sidebar, Header, HealthStrip) doesn't need data.
  // Pages use `useStore(s => s.isHydrated)` to show skeletons until data is ready.
  return <>{children}</>;
}
```

**Key design decision:** The `repo` is stored as a module-level singleton via `store/repo-ref.ts`, NOT in Zustand state. This avoids: (1) serialization issues (repo has async functions), (2) TypeScript errors from missing state type, (3) race conditions between `setState` and `loadX()` calls. Store slices call `getRepo()` to access the repo when performing mutations. The `setRepo()` function is idempotent — HMR will log a warning but safely replace the instance.

**Hydration signaling:** `isHydrated` is a store field (not local state) so any component can check `useStore(s => s.isHydrated)` to show skeletons until data is loaded. It's set atomically with the data in a single `setState` call.

**Step 2: Create `components/providers/ThemeProvider.tsx`**

```typescript
'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem>
      {children}
    </NextThemesProvider>
  );
}
```

**Step 3: Add to layout**

Wrap the main content in `app/layout.tsx` with the provider chain:
```tsx
<ClerkProvider>
  <ThemeProvider>
    <StoreProvider>
      {/* Sidebar, Header, HealthStrip, children */}
    </StoreProvider>
  </ThemeProvider>
</ClerkProvider>
```

**Important:** Add `<Toaster />` from `sonner` inside the layout for toast notifications.

**Step 3: Verify hydration works**

```bash
npm run dev
```

Visit http://localhost:3000. Open browser devtools → Application → localStorage. Should see `pic-ios-projects` with 18 projects, `pic-ios-portfolio-config` with full GAC data.

**Step 4: Commit**

```bash
git add components/providers/ app/layout.tsx
git commit -m "feat: store hydration provider — seeds 18 GAC projects on first load"
```

---

## Phase 1 Complete Checklist

After all 10 tasks:
- [x] Next.js 15 project builds with zero errors
- [x] Vitest configured with `@testing-library/react`
- [x] Dark mode wired (`darkMode: 'class'`, `next-themes` installed)
- [x] Unified type system with Zod schemas for all entities
- [x] FundingAllocation type defined (Phase 2 UI, type ready now)
- [x] Repository abstraction with localStorage implementation
- [x] 18 GAC projects seeded on first load
- [x] Zustand store with 5 slices (full implementations), hydrated via module-level repo singleton
- [x] PRISM calculation engine ported from AI-PRISM (including Ps formula)
- [x] Clerk auth with sign-in/sign-up, role-based permissions, and `usePermission` hook
- [x] App shell with collapsible sidebar (9 nav items + Ideas badge), header, health strip
- [x] All routes have placeholder pages (reference routes under `app/reference/`)
- [x] Custom `not-found.tsx` and `error.tsx` pages
- [x] Settings page with stage template viewer
- [x] Dev server runs and shows the full app shell

**Next:** Phase 2 (Core Views) — Dashboard, Pipeline (Kanban/Grid), Project Detail Drawer, Risk & Compliance. Saved separately as `docs/plans/2026-03-13-phase-2-core-views.md`.
