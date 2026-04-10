> **Historical document (Phase 1).** Auth references below (Clerk) were
> replaced by Better Auth in Phase 4.

# Phase 1 Audit — Corrections Required Before Phase 2

> Audited: 2026-03-15 by 5 parallel agents comparing Windsurf's Phase 1 implementation against AI-PRISM, InnovationOS-Demo, and PRISM-ECV source apps + architecture specs.

## Overall Verdict

Phase 1 is **structurally sound**. App shell, auth, PRISM calculations, repo layer, and routing are all correct. However, Windsurf did not reference the source apps, so several data completeness and store capability gaps exist that will block Phase 2 views.

## What Passed (no action needed)

- **PRISM calculation engine**: All formulas, weights, sub-weights, Ps regression, ECV, PV, multi-rater averaging match source exactly
- **App shell**: 11/11 routes, sidebar (primary + reference groups), header, health strip, dark mode, error boundaries
- **Auth**: Clerk middleware, sign-in/up, ClerkProvider, sign-out cleanup
- **Repo layer**: Zod validation on read/write, in-memory caching, namespaced localStorage keys, seed-on-first-load
- **Store architecture**: Immer produce(), try/catch + sonner toasts, HMR-safe repo-ref, isHydrated, StateCreator generics
- **PRISM types**: Complete match with AI-PRISM
- **Idea types**: Complete match with InnovationOS-Demo

## HIGH Priority — Fix Before Phase 2 Views

### H1: Seed 8 Synthe6 Startup Projects

**Problem:** `data/seed-projects.ts` has 18 projects (5 Tech Hub + 7 Round 2 + 6 Round 1 stubs) but zero Synthe6 startups. The spec requires S6-001 through S6-008.

**Source reference:** `docs/reference/seed-data-map.md` section "Synthe6 Startups (8)"

**Fix:** Add 8 projects to `data/seed-projects.ts`:
- IDs: S6-001 through S6-008
- Fields: `founderName` → `projectLead`, `technology` → append to `description`
- Stage: Use Startup/Accelerator template, not PIC Default
- Funding: $45,000 base for all
- `additionalInnovationFunding` and `techHubFunding` as metadata

**Impact:** Without this, Pipeline and Partners views will show only 69% of the real portfolio.

### H2: Complete Partner Ecosystem (48 missing)

**Problem:** Only 16 Partner entities seeded (ecosystem partners). Missing:
- 41 investing partners (exist as a separate `investingPartners[]` list but lack IDs and project cross-references)
- 7 cornerstone partners (not seeded at all)

**Source reference:** `docs/reference/seed-data-map.md` section "Partners (64 total)"

**Fix:** In `data/seed-portfolio-config.ts`:
1. Generate IDs for all 41 investing partners and add to `partnerEcosystem[]` with `type: 'investing'`
2. Add 7 cornerstone partners with `type: 'cornerstone'`
3. Ensure all partners have the base Partner schema fields

### H3: Filter Slice — Multi-Value Array Support

**Problem:** `store/filter-slice.ts` uses `string | null` per filter key. InnovationOS-Demo's `useFilters` supports `string[]` with AND/OR logic. Phase 2 Pipeline view needs multi-dimensional filtering (stage AND sector AND priority simultaneously).

**Source reference:** `~/dyad-apps/InnovationOS-Demo/hooks/useFilters.ts`

**Fix:** Change filter values from `string | null` to `string[] | null`. Update `setFilter` to toggle values within the array. Update any selector that reads filters to check array membership.

### H4: Ideas Slice — Add Workflow Actions

**Problem:** `store/ideas-slice.ts` has CRUD only. InnovationOS-Demo's `useIdeas` hook includes voting, status transitions, and promote-to-project. Without these, the Ideas page will be read-only.

**Source reference:** `~/dyad-apps/InnovationOS-Demo/hooks/useIdeas.ts` (lines 46-77)

**Fix:** Add these actions to `ideas-slice.ts`:
- `voteOnIdea(id: string, rating: number)` — push rating, recalculate average
- `updateIdeaStatus(id: string, status: IdeaStatus)` — transition status with validation
- `promoteIdeaToProject(id: string): Promise<Project>` — create Project from Idea, mark idea as promoted

## MEDIUM Priority — Fix During Phase 2

### M1: Add Missing Project Fields from InnovationOS-Demo

**Fields to add to `types/project.ts`:**
- `leadAllocation?: number` (0-100, percentage)
- `market?: string` (target market description)
- `helpNeeded?: HelpNeededCategory[]` (enum: funding, mentorship, technical, partnerships, regulatory)
- `sciNoteLink?: string` (external lab notebook URL)
- `images?: string[]` (project image URLs)
- `documents?: Document[]` (attached documents with name, url, type, uploadedAt)
- `strategicGoalIds?: string[]` (links to strategic goals for alignment tracking)

**Source reference:** `~/dyad-apps/InnovationOS-Demo/schemas.ts` lines 124-134

### M2: Enrich Partner Type per ADR-021

**Fields to add to Partner in `types/portfolio.ts`:**
- `website?: string`
- `sector?: string`
- `contacts?: Contact[]` (name, role, email, phone)
- `relationship?: RelationshipStatus` (enum: prospect, active, strategic, dormant)

**Source reference:** `docs/architecture/data-model.md` Partner entity + ADR-021

### M3: HealthStrip Theme Compliance

**Problem:** HealthStrip uses hardcoded `bg-slate-950 text-slate-50`. Should respect the active theme.

**Fix:** Replace hardcoded classes with theme-aware variants (e.g., `bg-background text-foreground` or conditional dark/light classes).

## LOW Priority — Phase 3+

### L1: ADR-018–035 Entity Types (11 types)

These entities are defined in `docs/architecture/data-model.md` but not yet in `types/`. They're Phase 3+ features — type them when implementing:

FundingOpportunity, ImpactEntry, GateDecision, CostShareEntry, PreCompetitiveBoundary, IPDisclosure, RegionalAsset, WorkforcePlacement, TRLEntry, MembershipRecord, RevenueEntry

## Execution Order

**Phase 2 kickoff should start with H1-H4 as "Task 0" before building any views:**

1. H1 + H2 (seed data) — can be done in parallel
2. H3 (filter slice) — required before Pipeline view
3. H4 (ideas slice) — required before Ideas view
4. M1 + M2 (type enrichment) — fold into the first view tasks that need them
5. Then proceed with Phase 2 core views
