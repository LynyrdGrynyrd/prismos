> **Historical plan.** Tech references below (Clerk, Turso, `src/` paths)
> reflect the original architecture. See phase4-plan.md for the current
> stack (Better Auth, Drizzle/libsql, repo-root layout).

# Phase 2: Core Views — Implementation Plan

> **For Windsurf/Claude:** REQUIRED — Read `CLAUDE.md`, `docs/architecture/phase-1-audit-corrections.md`, and `docs/reference/source-code-guide.md` before starting. Source apps are reference only — do not modify them. Rewrite all patterns for Next.js 15 App Router.

**Goal:** Build the interactive views that make InnovationOS usable: Portfolio Dashboard, Pipeline (Kanban/Grid), Project Detail Drawer, Risk & Compliance, Ideas Pipeline, PRISM Evaluation Drawer, and Partners Ecosystem. Also fix the 4 HIGH-priority corrections from the Phase 1 audit.

**Architecture:** All views are client components (`"use client"`) reading from the Zustand store. Data mutations go through store actions → repository → localStorage. PRISM and Project Detail are drawers (Sheet), not routes. Charts use Recharts exclusively.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS, shadcn/ui, Lucide icons, Zustand + Immer, Zod, Recharts, @tanstack/react-table

**Source apps (reference for UI patterns — do not copy directly):**
- InnovationOS: `C:\Users\jswanson\dyad-apps\InnovationOS-Demo\`
- AI-PRISM: `C:\Users\jswanson\dyad-apps\AI-PRISM\`
- PRISM-ECV: `C:\Users\jswanson\dyad-apps\PRISM-ECV Project Valuation Tool\`

**Design docs:**
- `docs/architecture/data-model.md` — unified schema
- `docs/architecture/navigation.md` — layout, routes, drawer specs
- `docs/architecture/phase-1-audit-corrections.md` — 4 HIGH fixes required first
- `docs/reference/source-code-guide.md` — file-by-file index of source patterns
- `docs/reference/prism-formulas.md` — verified PRISM/ECV formulas

## Implementation Status

Updated: 2026-03-15

_(Tasks 1-10 implemented. `npx tsc --noEmit` and `npm run build` passing after final polish.)_

---

## Task 0: Phase 1 Audit Corrections

> **MUST complete before any view tasks.** These fix data and store gaps that will block UI development.

**Files:**
- Modify: `data/seed-projects.ts`
- Modify: `data/seed-portfolio-config.ts`
- Modify: `store/filter-slice.ts`
- Modify: `store/ideas-slice.ts`
- Modify: `types/project.ts`
- Modify: `types/portfolio.ts`

### Step 1: Add 8 Synthe6 startup projects to seed data

**Reference:** `docs/reference/seed-data-map.md` section "Synthe6 Startups (8)"

Add to `data/seed-projects.ts` after the existing 18 projects:

```typescript
// Synthe6 Startups — S6-001 through S6-008
// All use 'startup-accelerator' stage template, $45K base funding
const SYNTHE6_STARTUPS: Project[] = [
  {
    id: 'S6-001',
    name: 'BioPolymer Solutions',
    description: 'Biodegradable polymer packaging from agricultural waste streams. Synthe6 Cohort 1.',
    stageTemplateId: 'startup-accelerator',
    stageId: 'cohort',
    gateStatus: 'idle',
    projectType: 'xpress',
    priority: 'medium',
    status: 'active',
    sector: 'environmental',
    tier: 'Startup/Synthe6',
    partnerName: 'BioPolymer Solutions LLC',
    projectLead: 'Founder Name',  // [NEEDS REAL DATA from PIC records]
    fundingSource: 'Synthe6 Program',
    fundingAmount: 45000,
    teamMembers: [],
    stakeholders: [],
    tasks: [],
    milestones: [],
    deliverables: [],
    risks: [],
    revenueProjections: [],
    evaluations: [],
    auditLog: [],
    comments: [],
    createdAt: '2025-06-01T00:00:00.000Z',
    updatedAt: '2025-06-01T00:00:00.000Z',
  },
  // ... S6-002 through S6-008 follow same shape
  // Fields to vary per startup: name, description, sector, projectLead
  // Sectors: environmental, energy, industrial-materials, healthcare, mobility
  // Some have additionalInnovationFunding: true (set fundingAmount higher)
  // Some have techHubFunding (append to description or add metadata)
];
```

Add all 8, then update the `SEED_PROJECTS` export to include them:

```typescript
export const SEED_PROJECTS: Project[] = [
  ...TECH_HUB_PROJECTS,
  ...INNOVATION_R2_PROJECTS,
  ...INNOVATION_R1_STUBS,
  ...SYNTHE6_STARTUPS,  // ← ADD THIS
];
```

**Verify:** Total project count should be 26 (18 + 8).

### Step 2: Complete partner ecosystem (48 missing)

**Reference:** `docs/reference/seed-data-map.md` section "Partners (64 total)"

In `data/seed-portfolio-config.ts`, the `investingPartners` array has 41 entries as `{ name, url, logo }` objects. Convert these to full `Partner` entities and merge with `partnerEcosystem`:

```typescript
// Generate IDs for investing partners
const investingPartnerEntities: Partner[] = INVESTING_PARTNERS.map((p, i) => ({
  id: `partner-inv-${String(i + 1).padStart(3, '0')}`,
  name: p.name,
  type: 'investing' as const,
  logoUrl: p.logo,
  website: p.url,
  projects: [],
  contacts: [],
}));

// Add 7 cornerstone partners
const cornerstonePartners: Partner[] = [
  { id: 'partner-cs-001', name: 'University of Akron', type: 'cornerstone', projects: [], contacts: [] },
  { id: 'partner-cs-002', name: 'Kent State University', type: 'cornerstone', projects: [], contacts: [] },
  { id: 'partner-cs-003', name: 'Case Western Reserve University', type: 'cornerstone', projects: [], contacts: [] },
  { id: 'partner-cs-004', name: 'Akron Children\'s Hospital', type: 'cornerstone', projects: [], contacts: [] },
  { id: 'partner-cs-005', name: 'Bounce Innovation Hub', type: 'cornerstone', projects: [], contacts: [] },
  { id: 'partner-cs-006', name: 'Greater Akron Chamber', type: 'cornerstone', projects: [], contacts: [] },
  { id: 'partner-cs-007', name: 'Team NEO', type: 'cornerstone', projects: [], contacts: [] },
];
```

Merge all into `partnerEcosystem` in the final `PortfolioConfig`:
```typescript
partnerEcosystem: [
  ...existingEcosystemPartners,  // 16 existing
  ...investingPartnerEntities,    // 41
  ...cornerstonePartners,         // 7
],                                // Total: 64
```

### Step 3: Upgrade filter slice to multi-value arrays

**Reference:** `~/dyad-apps/InnovationOS-Demo/hooks/useFilters.ts`

Replace `store/filter-slice.ts`:

```typescript
import type { StateCreator } from 'zustand';
import type { AppStore } from './index';

export type FilterKey = 'stage' | 'sector' | 'priority' | 'fundingSource' | 'status' | 'tier';

export interface FilterSlice {
  search: string;
  filters: Record<FilterKey, string[]>;
  sortField: string;
  sortDirection: 'asc' | 'desc';
  viewMode: 'kanban' | 'grid';
  setSearch: (query: string) => void;
  toggleFilter: (key: FilterKey, value: string) => void;
  setFilter: (key: FilterKey, values: string[]) => void;
  setSort: (field: string, direction: 'asc' | 'desc') => void;
  setViewMode: (mode: 'kanban' | 'grid') => void;
  clearFilters: () => void;
  activeFilterCount: () => number;
}

const EMPTY_FILTERS: Record<FilterKey, string[]> = {
  stage: [],
  sector: [],
  priority: [],
  fundingSource: [],
  status: [],
  tier: [],
};

export const createFilterSlice: StateCreator<AppStore, [], [], FilterSlice> = (set, get) => ({
  search: '',
  filters: { ...EMPTY_FILTERS },
  sortField: 'name',
  sortDirection: 'asc',
  viewMode: 'grid',

  setSearch: (query) => set({ search: query }),

  toggleFilter: (key, value) =>
    set((state) => {
      const current = state.filters[key];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { filters: { ...state.filters, [key]: next } };
    }),

  setFilter: (key, values) =>
    set((state) => ({ filters: { ...state.filters, [key]: values } })),

  setSort: (field, direction) => set({ sortField: field, sortDirection: direction }),
  setViewMode: (mode) => set({ viewMode: mode }),
  clearFilters: () => set({ search: '', filters: { ...EMPTY_FILTERS } }),

  activeFilterCount: () => {
    const state = get();
    return Object.values(state.filters).reduce((count, arr) => count + arr.length, 0)
      + (state.search.length > 0 ? 1 : 0);
  },
});
```

**Update any component that reads `filters`** — the shape changed from `string | null` to `string[]`. The pipeline filter bar will use `toggleFilter` for chip-style multi-select.

### Step 4: Add workflow actions to ideas slice

**Reference:** `~/dyad-apps/InnovationOS-Demo/hooks/useIdeas.ts` (lines 46-77)

Add these actions to `store/ideas-slice.ts` (keep existing CRUD):

```typescript
export interface IdeasSlice {
  // ... existing CRUD ...
  voteOnIdea: (id: string, rating: number) => Promise<void>;
  updateIdeaStatus: (id: string, status: Idea['status'], reason?: string) => Promise<void>;
  promoteIdeaToProject: (id: string) => Promise<void>;
}

// Inside createIdeasSlice:
voteOnIdea: async (id, rating) => {
  try {
    const repo = getRepo();
    const ideas = await repo.ideas.list();
    const idea = ideas.find((i) => i.id === id);
    if (!idea) return;

    // Store votes as an array in a custom field, or use evaluation scoring
    // For now, update the idea with the vote metadata
    const updated = await repo.ideas.update(id, {
      // The vote can be stored however fits the Idea schema
      // If using PRISM evaluation: idea.evaluation with lightweight scoring
    });
    set(
      produce((state: IdeasSlice) => {
        const index = state.ideas.findIndex((i) => i.id === id);
        if (index !== -1) state.ideas[index] = updated;
      }),
    );
    toast.success('Vote recorded');
  } catch (error) {
    console.error('Failed to vote on idea:', error);
    toast.error('Failed to record vote');
  }
},

updateIdeaStatus: async (id, status, reason) => {
  try {
    const patch: Partial<Idea> = { status };
    if (status === 'declined' && reason) {
      patch.declineReason = reason;
    }
    const updated = await getRepo().ideas.update(id, patch);
    set(
      produce((state: IdeasSlice) => {
        const index = state.ideas.findIndex((i) => i.id === id);
        if (index !== -1) state.ideas[index] = updated;
      }),
    );
    toast.success(`Idea ${status === 'promoted' ? 'promoted' : status}`);
  } catch (error) {
    console.error('Failed to update idea status:', error);
    toast.error('Failed to update idea status');
  }
},

promoteIdeaToProject: async (id) => {
  try {
    const repo = getRepo();
    const ideas = await repo.ideas.list();
    const idea = ideas.find((i) => i.id === id);
    if (!idea) return;

    // Create a new project from the idea
    const newProject = await repo.projects.create({
      name: idea.title,
      description: idea.description,
      stageTemplateId: 'pic-default',
      stageId: 'ideation',
      gateStatus: 'idle',
      projectType: 'light',
      priority: 'medium',
      status: 'active',
      sector: 'unknown',
      partnerName: idea.nominatedBy?.organization ?? idea.submittedBy,
      projectLead: idea.submittedBy,
      teamMembers: [],
      stakeholders: [],
      tasks: [],
      milestones: [],
      deliverables: [],
      risks: [],
      revenueProjections: [],
      evaluations: idea.evaluation ? [idea.evaluation] : [],
      auditLog: [{
        timestamp: new Date().toISOString(),
        user: 'System',
        change: `Promoted from idea: ${idea.title}`,
      }],
      comments: [],
    });

    // Mark idea as promoted
    await repo.ideas.update(id, { status: 'promoted' });

    set(
      produce((state: AppStore) => {
        state.projects.push(newProject);
        const ideaIndex = state.ideas.findIndex((i) => i.id === id);
        if (ideaIndex !== -1) state.ideas[ideaIndex].status = 'promoted';
      }),
    );

    toast.success(`"${idea.title}" promoted to project`);
  } catch (error) {
    console.error('Failed to promote idea:', error);
    toast.error('Failed to promote idea to project');
  }
},
```

### Step 5: Add missing Project fields (MEDIUM priority)

Add to `types/project.ts` inside `ProjectSchema`:

```typescript
// After line 119 (projectLead):
leadAllocation: z.number().min(0).max(100).optional(),
market: z.string().max(200).optional(),
helpNeeded: z.array(z.enum(['funding', 'mentorship', 'technical', 'partnerships', 'regulatory'])).optional(),
sciNoteLink: z.string().url().optional(),
images: z.array(z.string()).optional(),
documents: z.array(z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  type: z.string(),
  uploadedAt: z.string(),
})).optional(),
strategicGoalIds: z.array(z.string()).optional(),
```

**Seed data:** These are optional fields — existing seed data won't break. No seed changes required.

### Step 6: Enrich Partner type per ADR-021

In `types/portfolio.ts`, add to `PartnerSchema` (or the Partner interface):

```typescript
// Contact schema (shared with FundingOpportunity)
export const ContactSchema = z.object({
  id: z.string(),
  name: z.string(),
  title: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  notes: z.string().optional(),
});

export const RelationshipStatusSchema = z.object({
  stage: z.enum(['prospect', 'active', 'dormant', 'closed']),
  lastEngagement: z.string().optional(),
  nextAction: z.string().optional(),
  nextActionDate: z.string().optional(),
  notes: z.string().optional(),
});

// Add to PartnerSchema:
website: z.string().url().optional(),
sector: z.string().optional(),
contacts: z.array(ContactSchema).default([]),
relationship: RelationshipStatusSchema.optional(),
```

**Verify:** `npx tsc --noEmit && npm run build` — zero errors. Dev server shows 26 projects in pipeline.

---

## Task 1: Shared Filter Hook + Pipeline Utilities

**Files:**
- Create: `hooks/use-filtered-projects.ts`
- Create: `lib/format-utils.ts`

**Context:** Every view that shows projects needs filtering. Build a single hook that reads from the store and applies filters, search, and sorting.

**Reference:** `~/dyad-apps/InnovationOS-Demo/hooks/useFilters.ts`, `~/dyad-apps/InnovationOS-Demo/utils/formatting.ts`

**Step 1: Create `hooks/use-filtered-projects.ts`**

```typescript
'use client';

import { useMemo } from 'react';
import { useStore } from '@/store';
import type { Project } from '@/types/project';

export function useFilteredProjects(): Project[] {
  const projects = useStore((s) => s.projects);
  const search = useStore((s) => s.search);
  const filters = useStore((s) => s.filters);
  const sortField = useStore((s) => s.sortField);
  const sortDirection = useStore((s) => s.sortDirection);

  return useMemo(() => {
    let result = [...projects];

    // Text search
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.partnerName.toLowerCase().includes(q) ||
          (p.projectLead?.toLowerCase().includes(q) ?? false),
      );
    }

    // Multi-value filters (AND across keys, OR within values)
    for (const [key, values] of Object.entries(filters)) {
      if (values.length === 0) continue;
      result = result.filter((p) => {
        const field = p[key as keyof Project];
        if (typeof field === 'string') return values.includes(field);
        return false;
      });
    }

    // Sort
    result.sort((a, b) => {
      const aVal = a[sortField as keyof Project] ?? '';
      const bVal = b[sortField as keyof Project] ?? '';
      const cmp = String(aVal).localeCompare(String(bVal));
      return sortDirection === 'asc' ? cmp : -cmp;
    });

    return result;
  }, [projects, search, filters, sortField, sortDirection]);
}
```

**Step 2: Create `lib/format-utils.ts`**

```typescript
export function formatCurrencyShort(amount: number): string {
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(0)}K`;
  return `$${amount.toLocaleString()}`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function stageColor(stageId: string): string {
  const colors: Record<string, string> = {
    ideation: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    feasibility: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
    development: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
    execution: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200',
    commercialization: 'bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200',
    completed: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    'on-hold': 'bg-slate-100 text-slate-800 dark:bg-slate-900 dark:text-slate-200',
    // Startup/Accelerator
    application: 'bg-cyan-100 text-cyan-800',
    cohort: 'bg-indigo-100 text-indigo-800',
    pilot: 'bg-orange-100 text-orange-800',
    scale: 'bg-rose-100 text-rose-800',
    graduate: 'bg-green-100 text-green-800',
  };
  return colors[stageId] ?? 'bg-slate-100 text-slate-800';
}

export function priorityColor(priority: string): string {
  return {
    high: 'text-red-600 dark:text-red-400',
    medium: 'text-amber-600 dark:text-amber-400',
    low: 'text-slate-500 dark:text-slate-400',
  }[priority] ?? 'text-slate-500';
}
```

**Verify:** `npx tsc --noEmit` — no errors.

---

## Task 2: Portfolio Dashboard

**Files:**
- Modify: `app/dashboard/page.tsx`
- Create: `components/dashboard/portfolio-stats.tsx`
- Create: `components/dashboard/stage-funnel-chart.tsx`
- Create: `components/dashboard/sector-distribution-chart.tsx`
- Create: `components/dashboard/funding-overview.tsx`
- Create: `components/dashboard/recent-activity.tsx`

**Context:** The dashboard is the landing page. It shows portfolio-level KPIs, chart breakdowns, and recent activity. This is read-only — no mutations.

**Reference:** `~/dyad-apps/InnovationOS-Demo/components/Header/PortfolioStats.tsx`, `~/dyad-apps/InnovationOS-Demo/components/StatCard.tsx`

**Step 1: Create `components/dashboard/portfolio-stats.tsx`**

Top-level stat cards row. Shows 5 key metrics:

```typescript
'use client';

import { useStore } from '@/store';
import { Card, CardContent } from '@/components/ui/card';
import { Briefcase, DollarSign, Users, AlertTriangle, Lightbulb } from 'lucide-react';
import { formatCurrencyShort } from '@/lib/format-utils';

export function PortfolioStats() {
  const projects = useStore((s) => s.projects);
  const ideas = useStore((s) => s.ideas);
  const portfolioConfig = useStore((s) => s.portfolioConfig);

  const activeProjects = projects.filter((p) => p.status === 'active').length;
  const totalFunding = portfolioConfig?.fundingSources.reduce((sum, fs) => sum + fs.totalAmount, 0) ?? 0;
  const highRisks = portfolioConfig?.riskRegister.filter((r) => (r.likelihood * r.impact) >= 12).length ?? 0;
  const partnerCount = portfolioConfig?.partnerEcosystem.length ?? 0;
  const pendingIdeas = ideas.filter((i) => i.status === 'submitted' || i.status === 'under-review').length;

  const stats = [
    { label: 'Active Projects', value: activeProjects, icon: Briefcase, color: 'text-blue-600' },
    { label: 'Total Funding', value: formatCurrencyShort(totalFunding), icon: DollarSign, color: 'text-emerald-600' },
    { label: 'Partners', value: partnerCount, icon: Users, color: 'text-purple-600' },
    { label: 'High Risks', value: highRisks, icon: AlertTriangle, color: highRisks > 0 ? 'text-red-600' : 'text-slate-400' },
    { label: 'Pending Ideas', value: pendingIdeas, icon: Lightbulb, color: 'text-amber-600' },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
      {stats.map((stat) => (
        <Card key={stat.label}>
          <CardContent className="flex items-center gap-3 p-4">
            <stat.icon className={`h-8 w-8 ${stat.color}`} />
            <div>
              <p className="text-2xl font-bold">{stat.value}</p>
              <p className="text-sm text-muted-foreground">{stat.label}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
```

**Step 2: Create `components/dashboard/stage-funnel-chart.tsx`**

Bar chart showing project count per stage. Uses Recharts `BarChart`.

```typescript
'use client';

import { useMemo } from 'react';
import { useStore } from '@/store';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const STAGE_COLORS: Record<string, string> = {
  ideation: '#3b82f6',
  feasibility: '#8b5cf6',
  development: '#f59e0b',
  execution: '#10b981',
  commercialization: '#14b8a6',
  completed: '#22c55e',
  'on-hold': '#64748b',
};

export function StageFunnelChart() {
  const projects = useStore((s) => s.projects);

  const data = useMemo(() => {
    const counts: Record<string, number> = {};
    projects.forEach((p) => {
      counts[p.stageId] = (counts[p.stageId] ?? 0) + 1;
    });
    return Object.entries(counts)
      .map(([stage, count]) => ({ stage, count }))
      .sort((a, b) => b.count - a.count);
  }, [projects]);

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} layout="vertical" margin={{ left: 100 }}>
        <XAxis type="number" />
        <YAxis type="category" dataKey="stage" width={90} />
        <Tooltip />
        <Bar dataKey="count" radius={[0, 4, 4, 0]}>
          {data.map((entry) => (
            <Cell key={entry.stage} fill={STAGE_COLORS[entry.stage] ?? '#94a3b8'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
```

**Step 3: Create `components/dashboard/sector-distribution-chart.tsx`**

Pie chart of projects by sector. Same Recharts pattern — `PieChart` with `Pie`, `Cell`, `Tooltip`, `Legend`.

**Step 4: Create `components/dashboard/funding-overview.tsx`**

Card showing each FundingSource with amount, match amount, and progress bar toward disbursement. Uses `Progress` from shadcn/ui.

**Step 5: Create `components/dashboard/recent-activity.tsx`**

Lists the latest audit log entries across all projects, sorted by timestamp descending, limit 10.

**Step 6: Wire into `app/dashboard/page.tsx`**

```typescript
'use client';

import { PortfolioStats } from '@/components/dashboard/portfolio-stats';
import { StageFunnelChart } from '@/components/dashboard/stage-funnel-chart';
import { SectorDistributionChart } from '@/components/dashboard/sector-distribution-chart';
import { FundingOverview } from '@/components/dashboard/funding-overview';
import { RecentActivity } from '@/components/dashboard/recent-activity';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Portfolio Dashboard</h1>
      <PortfolioStats />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Projects by Stage</CardTitle></CardHeader>
          <CardContent><StageFunnelChart /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Sector Distribution</CardTitle></CardHeader>
          <CardContent><SectorDistributionChart /></CardContent>
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <FundingOverview />
        <RecentActivity />
      </div>
    </div>
  );
}
```

**Verify:** `npx tsc --noEmit && npm run build`. Dev server shows dashboard with real data from the 26 seeded projects.

---

## Task 3: Pipeline View (Kanban + Grid)

**Files:**
- Modify: `app/pipeline/page.tsx`
- Create: `components/pipeline/filter-bar.tsx`
- Create: `components/pipeline/project-card.tsx`
- Create: `components/pipeline/kanban-view.tsx`
- Create: `components/pipeline/grid-view.tsx`

**Context:** The Pipeline is the primary working view. Toggle between Kanban (columns = stages) and Grid (card grid). Filter bar above with multi-select chips. Clicking a project card opens the Project Detail Drawer (Task 5).

**Reference:**
- `~/dyad-apps/InnovationOS-Demo/components/ProjectKanbanView.tsx` — column layout, stage grouping
- `~/dyad-apps/InnovationOS-Demo/components/ProjectGridView.tsx` — card grid layout
- `~/dyad-apps/InnovationOS-Demo/components/Header/FilterBar.tsx` — filter chip UX

**Step 1: Create `components/pipeline/filter-bar.tsx`**

A horizontal bar with:
- Search input (left)
- Filter dropdowns: Stage, Sector, Priority, Funding Source (each is a multi-select using `DropdownMenuCheckboxItem`)
- Active filter count badge
- View mode toggle (Kanban/Grid icons)
- Sort dropdown
- Clear filters button

```typescript
'use client';

import { useStore } from '@/store';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuCheckboxItem } from '@/components/ui/dropdown-menu';
import { LayoutGrid, Columns, X, Search, Filter } from 'lucide-react';

// Props: availableStages, availableSectors, etc. derived from portfolioConfig + project data

export function FilterBar() {
  const search = useStore((s) => s.search);
  const setSearch = useStore((s) => s.setSearch);
  const filters = useStore((s) => s.filters);
  const toggleFilter = useStore((s) => s.toggleFilter);
  const viewMode = useStore((s) => s.viewMode);
  const setViewMode = useStore((s) => s.setViewMode);
  const clearFilters = useStore((s) => s.clearFilters);
  const activeFilterCount = useStore((s) => s.activeFilterCount);
  const projects = useStore((s) => s.projects);

  // Derive unique values from projects for filter options
  const stages = [...new Set(projects.map((p) => p.stageId))].sort();
  const sectors = [...new Set(projects.map((p) => p.sector))].sort();
  const priorities = ['high', 'medium', 'low'];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative flex-1 min-w-[200px]">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search projects..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Repeat this pattern for each filter key */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            Stage {filters.stage.length > 0 && <Badge className="ml-1">{filters.stage.length}</Badge>}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {stages.map((stage) => (
            <DropdownMenuCheckboxItem
              key={stage}
              checked={filters.stage.includes(stage)}
              onCheckedChange={() => toggleFilter('stage', stage)}
            >
              {stage}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Similar dropdowns for sector, priority */}

      <div className="flex items-center gap-1 border-l pl-2">
        <Button
          variant={viewMode === 'grid' ? 'default' : 'ghost'}
          size="icon"
          onClick={() => setViewMode('grid')}
        >
          <LayoutGrid className="h-4 w-4" />
        </Button>
        <Button
          variant={viewMode === 'kanban' ? 'default' : 'ghost'}
          size="icon"
          onClick={() => setViewMode('kanban')}
        >
          <Columns className="h-4 w-4" />
        </Button>
      </div>

      {activeFilterCount() > 0 && (
        <Button variant="ghost" size="sm" onClick={clearFilters}>
          <X className="mr-1 h-3 w-3" /> Clear ({activeFilterCount()})
        </Button>
      )}
    </div>
  );
}
```

**Step 2: Create `components/pipeline/project-card.tsx`**

A compact card showing: name, partner, stage badge (colored), priority indicator, funding amount, and a "Score" chip if PRISM evaluation exists (showing latest ECV). Clicking opens project detail.

**Props:** `project: Project`, `onClick: (id: string) => void`

Uses: `Card`, `Badge`, `stageColor()`, `priorityColor()`, `formatCurrencyShort()`

**Step 3: Create `components/pipeline/kanban-view.tsx`**

Columns grouped by `stageId`. Each column header shows stage name + count. Cards are `ProjectCard` components. Horizontal scroll on mobile.

**Reference:** Read `~/dyad-apps/InnovationOS-Demo/components/ProjectKanbanView.tsx` for the column grouping pattern. Do NOT implement drag-and-drop in Phase 2 — just visual columns.

```typescript
'use client';

import { useMemo } from 'react';
import { useStore } from '@/store';
import { useFilteredProjects } from '@/hooks/use-filtered-projects';
import { ProjectCard } from './project-card';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';

export function KanbanView({ onProjectClick }: { onProjectClick: (id: string) => void }) {
  const filteredProjects = useFilteredProjects();
  const portfolioConfig = useStore((s) => s.portfolioConfig);

  // Get stages from the PIC Default template
  const stages = useMemo(() => {
    const template = portfolioConfig?.stageTemplates.find((t) => t.id === 'pic-default');
    return template?.stages ?? [];
  }, [portfolioConfig]);

  const columns = useMemo(() => {
    return stages.map((stage) => ({
      stage,
      projects: filteredProjects.filter((p) => p.stageId === stage.id),
    }));
  }, [stages, filteredProjects]);

  return (
    <ScrollArea className="w-full">
      <div className="flex gap-4 pb-4" style={{ minWidth: `${columns.length * 280}px` }}>
        {columns.map(({ stage, projects }) => (
          <div key={stage.id} className="w-[270px] shrink-0">
            <div className="mb-3 flex items-center justify-between rounded-lg bg-muted px-3 py-2">
              <span className="text-sm font-semibold">{stage.name}</span>
              <span className="text-xs text-muted-foreground">{projects.length}</span>
            </div>
            <div className="space-y-2">
              {projects.map((project) => (
                <ProjectCard key={project.id} project={project} onClick={onProjectClick} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}
```

**Step 4: Create `components/pipeline/grid-view.tsx`**

Responsive card grid using CSS grid (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`). Same `ProjectCard` component.

**Step 5: Wire into `app/pipeline/page.tsx`**

```typescript
'use client';

import { useState } from 'react';
import { useStore } from '@/store';
import { FilterBar } from '@/components/pipeline/filter-bar';
import { KanbanView } from '@/components/pipeline/kanban-view';
import { GridView } from '@/components/pipeline/grid-view';
// ProjectDetailDrawer will be added in Task 5

export default function PipelinePage() {
  const viewMode = useStore((s) => s.viewMode);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Pipeline</h1>
      <FilterBar />
      {viewMode === 'kanban'
        ? <KanbanView onProjectClick={setSelectedProjectId} />
        : <GridView onProjectClick={setSelectedProjectId} />
      }
      {/* <ProjectDetailDrawer projectId={selectedProjectId} onClose={() => setSelectedProjectId(null)} /> */}
    </div>
  );
}
```

**Verify:** `npx tsc --noEmit && npm run build`. Dev server shows 26 projects in both Kanban and Grid views. Filters work with multi-select.

---

## Task 4: Risk & Compliance View

**Files:**
- Modify: `app/risk/page.tsx`
- Create: `components/risk/risk-matrix.tsx`
- Create: `components/risk/kpi-tracker.tsx`
- Create: `components/risk/risk-table.tsx`

**Context:** Combines the portfolio risk register (5x5 matrix) with KPI tracking against 2031 performance targets. Two-panel layout: matrix on left, KPI progress on right.

**Reference:** `~/dyad-apps/InnovationOS-Demo/components/RiskMatrixView.tsx`

**Step 1: Create `components/risk/risk-matrix.tsx`**

5x5 grid (likelihood x impact). Each cell shows dots for risks in that position. Color intensity by risk count. Click a cell to filter the risk table below.

The matrix is a CSS grid with 5 rows x 5 columns. Y-axis = likelihood (1-5, bottom to top), X-axis = impact (1-5, left to right). Colors: green (score 1-4), yellow (5-9), orange (10-15), red (16-25).

**Step 2: Create `components/risk/kpi-tracker.tsx`**

Shows each of the 9 performance metrics from `portfolioConfig.performanceTargets`. For each: metric name, current value (computed from projects/impact data), target value, progress bar, % complete.

Since Impact Ledger (ADR-022) is Phase 3, use placeholder current values or derive from seed data where possible (e.g., active project count for "Active Projects" target).

**Step 3: Create `components/risk/risk-table.tsx`**

Data table using `@tanstack/react-table` showing all portfolio-level risks. Columns: Description, Likelihood, Impact, Score, Category, Owner, Status, Mitigation. Sortable headers. Status badge colored by severity.

**Step 4: Wire into `app/risk/page.tsx`**

Two-column layout on desktop, stacked on mobile:
```
<div className="grid gap-6 lg:grid-cols-2">
  <RiskMatrix />
  <KpiTracker />
</div>
<RiskTable />
```

**Verify:** `npx tsc --noEmit && npm run build`. Risk matrix shows 6 seeded risks positioned correctly.

---

## Task 5: Project Detail Drawer

**Files:**
- Create: `components/project-detail/project-detail-drawer.tsx`
- Create: `components/project-detail/overview-tab.tsx`
- Create: `components/project-detail/tasks-tab.tsx`
- Create: `components/project-detail/risks-tab.tsx`
- Create: `components/project-detail/financials-tab.tsx`
- Create: `components/project-detail/evaluations-tab.tsx`
- Create: `components/project-detail/activity-tab.tsx`

**Context:** The project detail is a `Sheet` (shadcn/ui) that slides over from the right, ~60% viewport width on desktop, full-screen on mobile. It has 6 tabs matching the navigation.md spec.

**Reference:**
- `~/dyad-apps/InnovationOS-Demo/components/ProjectDetailModal.tsx` — tab structure
- `~/dyad-apps/InnovationOS-Demo/components/ProjectOverviewTab.tsx` — field layout
- `~/dyad-apps/InnovationOS-Demo/components/ProjectFinancialsTab.tsx` — financial cards
- `~/dyad-apps/InnovationOS-Demo/components/ProjectRisksTab.tsx` — risk list
- `~/dyad-apps/InnovationOS-Demo/components/ProjectTasksTab.tsx` — task list

**Step 1: Create `components/project-detail/project-detail-drawer.tsx`**

```typescript
'use client';

import { useStore } from '@/store';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { OverviewTab } from './overview-tab';
import { TasksTab } from './tasks-tab';
import { RisksTab } from './risks-tab';
import { FinancialsTab } from './financials-tab';
import { EvaluationsTab } from './evaluations-tab';
import { ActivityTab } from './activity-tab';
import { stageColor } from '@/lib/format-utils';

interface Props {
  projectId: string | null;
  onClose: () => void;
}

export function ProjectDetailDrawer({ projectId, onClose }: Props) {
  const project = useStore((s) => s.projects.find((p) => p.id === projectId));

  if (!project) return null;

  return (
    <Sheet open={!!projectId} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="w-full sm:w-[60vw] sm:max-w-[900px] overflow-y-auto">
        <SheetHeader>
          <div className="flex items-center gap-3">
            <SheetTitle className="text-xl">{project.name}</SheetTitle>
            <Badge className={stageColor(project.stageId)}>{project.stageId}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">{project.partnerName}</p>
        </SheetHeader>

        <Tabs defaultValue="overview" className="mt-4">
          <TabsList className="w-full grid grid-cols-6">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="tasks">Tasks</TabsTrigger>
            <TabsTrigger value="risks">Risks</TabsTrigger>
            <TabsTrigger value="financials">Financials</TabsTrigger>
            <TabsTrigger value="evaluations">Evaluations</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </TabsList>

          <TabsContent value="overview"><OverviewTab project={project} /></TabsContent>
          <TabsContent value="tasks"><TasksTab project={project} /></TabsContent>
          <TabsContent value="risks"><RisksTab project={project} /></TabsContent>
          <TabsContent value="financials"><FinancialsTab project={project} /></TabsContent>
          <TabsContent value="evaluations"><EvaluationsTab project={project} /></TabsContent>
          <TabsContent value="activity"><ActivityTab project={project} /></TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
```

**Step 2: Build each tab component** — each receives `project: Project` and renders the relevant data. Overview is read/edit fields, Tasks shows a checklist, Risks shows project-level risk cards, Financials shows budget/revenue, Evaluations lists past PRISM scores with a "Run New Evaluation" button (connects to Task 7), Activity shows audit log + comments.

**Step 3: Wire into Pipeline page** — uncomment the `ProjectDetailDrawer` in `app/pipeline/page.tsx`.

**Verify:** Click any project card → drawer opens with correct data across all 6 tabs.

---

## Task 6: Ideas Pipeline

**Files:**
- Modify: `app/ideas/page.tsx`
- Create: `components/ideas/idea-card.tsx`
- Create: `components/ideas/idea-submission-modal.tsx`
- Create: `components/ideas/ideas-pipeline.tsx`

**Context:** Ideas are organized by status: Submitted → Under Review → Promoted / Declined. Each card shows title, submitter, source, date, and action buttons (review, score, promote, decline). The submission modal uses react-hook-form + zod.

**Reference:**
- `~/dyad-apps/InnovationOS-Demo/components/IdeasView.tsx` — pipeline layout
- `~/dyad-apps/InnovationOS-Demo/components/IdeaCard.tsx` — card content
- `~/dyad-apps/InnovationOS-Demo/components/IdeaSubmissionModal.tsx` — form fields

**Step 1: Create `components/ideas/idea-card.tsx`**

Shows: title, description (truncated), submittedBy, source badge, timestamp, status badge. Action buttons based on status:
- `submitted`: "Start Review" button → transitions to `under-review`
- `under-review`: "Promote to Project" button + "Decline" button (opens reason dialog)
- `promoted`: "View Project" link
- `declined`: Decline reason shown

**Step 2: Create `components/ideas/idea-submission-modal.tsx`**

Dialog with form fields: title, description, submittedBy, nominatedBy (optional nested: name, organization, role), source (select from enum). Uses `react-hook-form` + `@hookform/resolvers/zod` with `IdeaSchema`.

**Step 3: Create `components/ideas/ideas-pipeline.tsx`**

4-column layout (Submitted, Under Review, Promoted, Declined) like a Kanban. Alternatively, a tabbed view with counts in tab headers. The `ideas` store slice provides data.

**Step 4: Wire into `app/ideas/page.tsx`**

Add a "Submit New Idea" button in the header that opens the modal. Display the pipeline view below.

**Verify:** Submit a new idea → appears in "Submitted" column. Click "Start Review" → moves to "Under Review". Click "Promote" → creates a new Project, idea moves to "Promoted".

---

## Task 7: PRISM Evaluation Drawer

**Files:**
- Create: `components/prism/prism-drawer.tsx`
- Create: `components/prism/criteria-scoring.tsx`
- Create: `components/prism/financials-panel.tsx`
- Create: `components/prism/results-panel.tsx`
- Create: `components/prism/rater-selector.tsx`
- Create: `components/prism/scenario-tabs.tsx`

**Context:** PRISM is a full-height drawer (Sheet) launched from Project Detail → "Run Evaluation", Pipeline → multi-select → "Compare", or Ideas → "Score Idea". It uses the `prismSlice` for ephemeral session state. Calculations are driven by `lib/prism-calculations.ts` (already verified correct).

**Reference:**
- `~/dyad-apps/AI-PRISM/src/components/IndividualScorecard.tsx` — slider inputs per sub-factor
- `~/dyad-apps/AI-PRISM/src/components/Scorecard.tsx` — score display
- `~/dyad-apps/AI-PRISM/src/components/Financials.tsx` — ECV input fields
- `~/dyad-apps/AI-PRISM/src/components/CriteriaProfile.tsx` — radar chart
- `~/dyad-apps/AI-PRISM/src/components/ScenarioSelector.tsx` — scenario tabs
- `~/dyad-apps/AI-PRISM/src/components/GroupScorecard.tsx` — multi-rater view

**Step 1: Create `components/prism/prism-drawer.tsx`**

Full-height Sheet from right. Contains:
1. Scenario tabs (add/switch scenarios)
2. Rater selector (add raters, switch active rater)
3. Three-panel layout:
   - Left: Criteria scoring (7 criteria, each with 2-3 sub-factors, slider 0-10)
   - Center: Results (totalScore, Ps, ECV, radar chart)
   - Right: Financials (devCost, commCost, discountRate, cashFlows table)
4. "Save Evaluation" button → saves to project.evaluations[]

**Step 2: Create `components/prism/criteria-scoring.tsx`**

For each of the 7 PRISM criteria:
- Collapsible section (Accordion) showing criterion name + weight + current main score
- Inside: 2-3 sub-factors, each with a label, slider (0-10, step 0.5), and numeric display
- When any slider changes → recalculate via `calculateAllForScenario()` → update prismSlice

Use constants from `types/prism.ts` (`PRISM_CRITERIA`, `SUB_WEIGHTS`).

**Step 3: Create `components/prism/financials-panel.tsx`**

Input fields for: developmentCost, commercializationCost, discountRate (%). Cash flows table with add/remove row (year, value). All changes trigger recalculation.

**Step 4: Create `components/prism/results-panel.tsx`**

Displays calculated values: totalScore, Ps (with gauge/progress visualization), PV, ECV. Recharts `RadarChart` showing the 7 criteria main scores. Color-coded: green (>70 Ps), amber (40-70), red (<40).

**Step 5: Wire launch contexts**

- In `components/project-detail/evaluations-tab.tsx`: "Run New Evaluation" button opens PrismDrawer scoped to that project
- In `app/pipeline/page.tsx`: (Phase 3 — multi-select comparison mode)
- In `components/ideas/idea-card.tsx`: "Score Idea" button opens lightweight PrismDrawer (skip financials)

**Verify:** Open project detail → Evaluations tab → "Run New Evaluation" → drawer opens → score sub-factors → see Ps/ECV update live → Save → evaluation persists in project.evaluations[].

---

## Task 8: Partners Ecosystem View

**Files:**
- Modify: `app/partners/page.tsx`
- Create: `components/partners/partner-card.tsx`
- Create: `components/partners/partner-grid.tsx`
- Create: `components/partners/partner-stats.tsx`

**Context:** Shows all 64 partners organized by type (cornerstone, investing, research, community). Each card shows name, type badge, project count, logo, and health indicator (ADR-019). Cornerstone partners get a featured row at top.

**Reference:** `docs/architecture/data-model.md` Partner entity

**Step 1: Create partner stats row** — total partners, by type breakdown, health summary (green/yellow/red counts)

**Step 2: Create `components/partners/partner-card.tsx`** — name, type badge, project count, logo (or initials avatar), health dot (green/yellow/red), click to expand showing contacts and relationship status

**Step 3: Create `components/partners/partner-grid.tsx`** — sections: Cornerstone (featured row), Research, Investing (compact grid with logos), Community

**Step 4: Wire into page** with search filter for partner name

**Verify:** Page shows all 64 partners organized by type. Cornerstone partners featured at top.

---

## Task 9: Reference Pages (Timeline, Infrastructure, Funding, Governance)

**Files:**
- Modify: `app/(reference)/timeline/page.tsx`
- Modify: `app/(reference)/infrastructure/page.tsx`
- Modify: `app/(reference)/funding/page.tsx`
- Modify: `app/governance/page.tsx`

**Context:** These are simpler data-display pages reading from `portfolioConfig`. Build them as clean, readable layouts — no complex interactivity needed.

**Step 1: Timeline page** — vertical timeline of 12 milestones. Each shows date, label, status badge (complete/in-progress/planned). Use a vertical line with dots.

**Step 2: Infrastructure page** — Card showing pilot facility details: name, location, funding, specs (sqft, bays, reactor volume), construction timeline, manager. Reference `portfolioConfig.infrastructure[0]`.

**Step 3: Funding page** — Cards for each of the 3 funding sources: name, agency, total amount, match amount, award date, status. Total bar showing aggregate funding.

**Step 4: Governance page** — Three sections: Leadership Committee (names + roles), Advisory Council (member count + established date), Operational Staff (name + title cards).

**Verify:** All 4 pages render correctly with seeded data.

---

## Task 10: Verification & Polish

**Files:**
- Modify: various (fix any tsc/build errors)

**Step 1: Full build verification**
```bash
npx tsc --noEmit
npm run build
npm run dev
```

**Step 2: Manual smoke test checklist**
- [ ] Dashboard shows stats for 26 projects, 64 partners, 3 funding sources
- [ ] Pipeline Kanban groups projects by stage (PIC Default + Startup/Accelerator templates)
- [ ] Pipeline Grid shows all 26 projects as cards
- [ ] Filter by stage shows only matching projects
- [ ] Filter by sector works with multi-select
- [ ] Clear filters resets all
- [ ] Click project card → detail drawer opens
- [ ] All 6 tabs in project detail show data
- [ ] PRISM drawer opens from evaluations tab
- [ ] PRISM sub-factor sliders update Ps/ECV live
- [ ] Save PRISM evaluation persists to project
- [ ] Ideas page shows submission form
- [ ] Submitting an idea works (appears in store)
- [ ] Promoting an idea creates a project
- [ ] Partners page shows 64 partners by type
- [ ] Risk matrix positions 6 risks correctly
- [ ] KPI tracker shows performance targets
- [ ] Timeline shows 12 milestones
- [ ] Infrastructure shows pilot facility
- [ ] Funding shows 3 sources with totals
- [ ] Governance shows leadership + advisory + staff
- [ ] Dark mode works across all views
- [ ] Mobile layout is usable (sidebar collapses, drawers go full-screen)

**Step 3: Update implementation status** at the top of this file.

**Step 4: Update `docs/architecture/feature-roadmap.md`** to reflect Phase 2 completion.

---

## After Phase 2

Phase 2 delivers a **fully functional portfolio management app** with real data, interactive filtering, PRISM scoring, and ideas pipeline. What comes next (Phase 3+):

- **Funding Pipeline Kanban** (ADR-020) — new store slice + Kanban view at `/funding/pipeline`
- **Economic Impact Ledger** (ADR-022) — data entry per project, aggregate reporting
- **Cost-Share Ledger** (ADR-032) — 2 CFR 200.306 compliance tracking
- **TRL Tracker** (ADR-030) — per-project technology readiness history
- **Pivot/Kill Decision Log** (ADR-031) — structured gate decisions
- **Report Automation** (ADR-025) — templated report builder
- **Partner Value Dashboard** (ADR-027) — per-partner ROI
- **Workforce Pipeline** (ADR-028) — placement tracking
