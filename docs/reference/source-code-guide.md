# Source Code Reference Guide

> When implementing features, **read these files for patterns and logic** — do NOT copy them directly.
> Source apps are Vite SPAs (client-only React). InnovationOS is Next.js 15 App Router. Rewrite to fit the new paradigm.
>
> **Also see:** `docs/plans/archive/ui-patterns-2026-03.md`, the UI patterns extracted from the source apps in March 2026 (history). PrismOS's current design rules are in `docs/reference/design-system.md`.

## Source App Locations

These are the original source apps PrismOS was built from. They are reference material for understanding business logic origins, not active dependencies. All relevant logic has been ported into PrismOS.

| App | Description |
|-|-|
| AI-PRISM | Original Vite SPA (not published — local dev reference only) |
| InnovationOS-Demo | Original Next.js fork (not published — local dev reference only) |
| PRISM-ECV Tool | Standalone ECV calculator (not published — local dev reference only) |

Note: `src/` paths below refer to the source apps listed above, NOT to PrismOS (which has no `src/` directory).

## Business Logic (MUST reference when implementing calculations)

| File | What it contains | Use when implementing |
|-|-|-|
| AI-PRISM `src/utils.ts` | Scoring + ECV calculations (81 lines) | PRISM scoring engine, ECV/PV formulas |
| AI-PRISM `src/constants.ts` | 7 criteria, weights, sub-factors, sub-weights | PRISM constants/config |
| AI-PRISM `src/schemas.ts` | Zod validation schemas for PRISM data | Zod schema definitions in `types/` |
| AI-PRISM `src/store/useProjectStore.ts` | Zustand store with PRISM evaluation state | `store/prismSlice.ts` |
| InnovationOS `utils/scoring.ts` | Project scoring algorithms | Project health scores, pipeline metrics |
| InnovationOS `utils/financials.ts` | Financial formatting and calculations | Dashboard financial displays |
| InnovationOS `utils/formatting.ts` | Number/date formatting helpers | Shared formatting in `lib/` |
| InnovationOS `utils/reporting.ts` | Report generation logic | Report automation (ADR-025) |
| InnovationOS `utils/csv.ts` | CSV export utilities | Data export features |
| PRISM-ECV `src/lib/ecv-core.ts` | Standalone ECV calculation engine | ECV math verification |
| PRISM-ECV `src/lib/calculations.ts` | Extended scoring calculations | Complex scoring scenarios |
| PRISM-ECV `src/lib/portfolio-management.ts` | Portfolio-level aggregation | Portfolio dashboard metrics |
| PRISM-ECV `src/lib/pdf-export.ts` | PDF report generation | Report export functionality |

## Seed Data (reference for building data layer)

| File | What it contains |
|-|-|
| InnovationOS `constants.ts` (307 lines) | Stage definitions, default projects, mock data |
| PIC Dashboard `src/data.ts` | Real GAC portfolio: 18 projects, 64 partners, risk register, governance |

See `seed-data-map.md` for field-by-field mappings from PIC Dashboard.

## UI Component Patterns (reference for layout, NOT code)

When building a component, read the equivalent source component for **UX patterns** (what data is shown, how interactions work), then implement fresh in Next.js + shadcn/ui.

| Feature | Reference component | Pattern to borrow |
|-|-|-|
| Kanban board | InnovationOS `components/ProjectKanbanView.tsx` | Column layout, drag targets, card content |
| Grid view | InnovationOS `components/ProjectGridView.tsx` | Card grid layout, status badges |
| Project detail | InnovationOS `components/ProjectDetailModal.tsx` | Tab structure (Overview, Plan, Risks, Tasks, Financials) |
| Project overview tab | InnovationOS `components/ProjectOverviewTab.tsx` | Field layout, edit patterns |
| Project financials tab | InnovationOS `components/ProjectFinancialsTab.tsx` | Financial display cards |
| Risk matrix | InnovationOS `components/RiskMatrixView.tsx` | 5x5 grid layout, dot placement |
| Ideas pipeline | InnovationOS `components/IdeasView.tsx` + `IdeaCard.tsx` | Card layout, voting, status flow |
| Idea submission | InnovationOS `components/IdeaSubmissionModal.tsx` | Form fields, validation UX |
| PRISM scorecard | AI-PRISM `src/components/Scorecard.tsx` | Score display, radar chart |
| Individual rating | AI-PRISM `src/components/IndividualScorecard.tsx` | Slider inputs, sub-factor layout |
| Group scorecard | AI-PRISM `src/components/GroupScorecard.tsx` | Multi-rater comparison view |
| PRISM financials | AI-PRISM `src/components/Financials.tsx` | ECV inputs, cash flow table |
| Dashboard stats | InnovationOS `components/Header/PortfolioStats.tsx` | KPI card layout |
| Filter bar | InnovationOS `components/Header/FilterBar.tsx` | Filter chip UX, dropdown selectors |
| Roadmap/timeline | InnovationOS `components/RoadmapView.tsx` | Timeline visualization |
| Strategy view | InnovationOS `components/StrategyView.tsx` | Strategic alignment display |
| Reports | InnovationOS `components/ReportsDashboard.tsx` | Report template selection |
| Gate review | InnovationOS `components/GatePacketModal.tsx` | Gate review packet structure |
| Resource allocation | InnovationOS `components/ResourceView.tsx` | Resource assignment UI |

## State Management Patterns

| Source | Pattern | Adapt to |
|-|-|-|
| AI-PRISM `src/store/useProjectStore.ts` | Zustand with persist middleware | Already using Zustand + Immer in new project |
| InnovationOS `context/AppContext.tsx` | React Context (old pattern) | Convert to Zustand slices |
| InnovationOS `hooks/useProjects.ts` | Custom hooks wrapping context | Hooks wrapping Zustand selectors |
| InnovationOS `hooks/useFilters.ts` | Filter state management | `store/filterSlice.ts` |
| InnovationOS `hooks/useIdeas.ts` | Ideas CRUD operations | `store/ideasSlice.ts` |

## What NOT to Reference

- `components/ui/` in any source app — already have fresh shadcn/ui installed
- `index.css` / `globals.css` — Tailwind config is different
- `vite.config.ts` — not applicable to Next.js
- `vercel.json` — Next.js handles this automatically
- `metadata.json` — Dyad-specific, not needed
