> **Historical plan.** Tech references below (Clerk, Turso, `src/` paths)
> reflect the original architecture. See phase4-plan.md for the current
> stack (Better Auth, Drizzle/libsql, repo-root layout).

# PIC InnovationOS — Design Document

> **For Claude:** This is the approved design document. Use `superpowers:writing-plans` to create implementation plans from this design.

**Goal:** Merge three prototype apps (PIC Portfolio Dashboard, InnovationOS, AI-PRISM) into a unified innovation portfolio management platform for the Polymer Industry Cluster at the Greater Akron Chamber.

**Target users:**
- **Innovation Director** — daily pipeline management, PRISM evaluations, portfolio configuration
- **Evaluators** — PRISM scoring during gate reviews and portfolio prioritization
- **Board/Committee members** — read-only dashboards, governance, exported reports

**Architecture:** Next.js App Router with Zustand client-side state, Clerk auth, repository abstraction (localStorage → Turso). PRISM scoring is a contextual drawer workflow, not a nav view.

---

## Architecture Decision Record Summary

All decisions logged with rationale in `docs/architecture/decisions.md`.

| ADR | Decision |
|-|-|
| 001 | InnovationOS Project type as single source of truth |
| 002 | SQLite / Turso for persistence (behind repository abstraction) |
| 003 | Configurable stage-gate templates (PIC Default, Grant Lifecycle, Startup/Accelerator) |
| 004 | Unified risk model — optional `projectId` (portfolio + project risks on same matrix) |
| 005 | BYOK AI integration — provider-agnostic, placeholders Phase 1 |
| 006 | Ideas pipeline — internal + external submission with originator attribution |
| 007 | PRISM portfolio prioritization — ranked table + radar chart comparison matrix |
| 008 | Build-your-own report export with preset templates |
| 009 | Clerk auth with 3 roles (director / evaluator / viewer) |
| 010 | Next.js App Router over Vite SPA |
| 011 | Settings page + inline shortcuts |

---

## Tech Stack

| Layer | Choice | Rationale |
|-|-|-|
| Framework | Next.js 15 (App Router) + React 19 + TypeScript | Server routes for Turso, Clerk middleware, Vercel-native |
| Styling | Tailwind CSS + shadcn/ui + Lucide icons | All three source apps use this |
| State | Zustand + Immer (client-side slices) | Best of the three approaches; PRISM already uses it |
| Auth | Clerk | Works with Next.js, free tier 10K MAU, org support |
| Validation | Zod | InnovationOS + PRISM both use it |
| Charts | Recharts | React-native; replace PIC's Chart.js |
| AI | Provider-agnostic BYOK (OpenAI-compatible) | Placeholder Phase 1; org chooses their own model |
| Persistence | localStorage → Turso (SQLite edge) | Repository abstraction; zero-config to start |
| Deployment | Vercel | First-class Next.js support |
| Testing | Vitest + Testing Library | Standard for Next.js projects |

---

## Data Model

Full schemas in `docs/architecture/data-model.md`. Key entities:

### Project (extended from InnovationOS)
- Identity: id, name, description
- Classification: stageTemplateId, stageId, gateStatus, projectType, priority, sector
- Funding (from PIC): fundingSource, fundingAmount, tier
- People: partnerName, projectLead, teamMembers[], stakeholders[]
- Planning: tasks[], milestones[], deliverables[], risks[]
- Financials: budgetCapEx, budgetOpEx, revenueProjections[]
- **PRISM: evaluations[]** — one PrismEvaluation per review occasion
- Metadata: auditLog[], comments[], createdAt, updatedAt

### PrismEvaluation (from AI-PRISM)
- triggeredBy: 'gate-review' | 'idea-triage' | 'portfolio-rank'
- scenarios[] (each with raters, financials, calculations)
- ECV formula: (Ps/100) × PV - (devCost + commCost)

### Risk (unified)
- Optional projectId (null = portfolio-level)
- 5×5 likelihood/impact matrix
- Portfolio risks: square markers; project risks: circle markers

### StageTemplate (configurable — ADR-003)
- Built-in: PIC Default, Grant Lifecycle, Startup/Accelerator
- Custom templates creatable by Director
- Projects reference a template + stage within it

### Idea (open innovation — ADR-006)
- source: internal | partner | advisory-council | community | accelerator
- nominatedBy: { name, organization, role } for attribution
- Optional lightweight PrismEvaluation for scoring

### PortfolioConfig (portfolio-level, not per-project)
- fundingSources[], governanceStructure, performanceTargets
- quarterlySnapshots[], partnerEcosystem[], timelineMilestones[], infrastructure[]
- stageTemplates[]

---

## Navigation

Full layout in `docs/architecture/navigation.md`.

### Primary Sidebar (daily use)
| View | What it shows |
|-|-|
| Dashboard | Portfolio stats, funding donut, trends, KPI progress |
| Pipeline | Kanban/Grid of all projects, filters, stage-gate workflow |
| Risk & Compliance | Unified 5×5 risk matrix + KPI vs 2031 targets |
| Governance | Leadership committee, advisory council, reporting calendar |
| Partners | Cornerstone + investing partners, project partner breakdown |

### Secondary Sidebar (reference)
| View | What it shows |
|-|-|
| Timeline | 2022-2031 milestones |
| Infrastructure | Pilot facility specs |
| Funding Sources | Detailed breakdown by program |
| Ideas | Submission pipeline, scoring, promote to project |

### PRISM (drawer — not in nav)
Launchable from 3 contexts:
1. **Project detail** → "Run Evaluation" → full PRISM (criteria + financials + ECV)
2. **Pipeline multi-select** → "Compare (PRISM)" → side-by-side radar chart + ECV table
3. **Ideas view** → "Score Idea" → lightweight PRISM (criteria only, skip financials)

### Project Detail (slide-over drawer)
Tabs: Overview, Tasks & Milestones, Risks, Financials, Evaluations, Activity

### Settings (/settings — Director only)
Tabs: Profile, Stage Templates, AI Provider, Users & Roles, Report Presets, Portfolio Config
Inline shortcuts from relevant views (gear/pencil icons link to settings anchors)

---

## Auth & Permissions (Clerk — ADR-009)

| Permission | Director | Evaluator | Viewer |
|-|-|-|-|
| View all views | ✓ | ✓ | ✓ |
| Edit projects | ✓ | — | — |
| Run PRISM evaluations | ✓ | ✓ | — |
| Submit ideas | ✓ | ✓ | ✓ |
| Manage ideas (promote/decline) | ✓ | — | — |
| Edit portfolio config | ✓ | — | — |
| Export reports | ✓ | ✓ | ✓ |
| Manage users, settings | ✓ | — | — |

---

## Reporting (ADR-008)

Report builder modal with:
- **Preset templates:** Board Summary, Committee Report, Federal Report, Full Portfolio
- **Section checkboxes:** Portfolio Stats, Funding, Projects, Risks, KPIs, Governance, Partners, PRISM Scores, Timeline, Infrastructure
- **Custom presets:** Save/load checkbox combinations
- **Output:** Print-ready HTML in new tab

---

## Persistence (ADR-002, ADR-010)

Full strategy in `docs/architecture/persistence.md`.

- **Phase 1:** localStorage behind repository abstraction (`repo.projects.list()`)
- **Phase 2+:** Swap to Turso via `createTursoRepo()` — same interface, one file change
- **Seed data:** PIC's real GAC portfolio auto-loads on first visit
- **Zod validation:** Every localStorage read validates before entering store

---

## Implementation Phases

### Phase 1: Foundation (Week 1-2)
- Next.js scaffold (App Router + Tailwind + shadcn/ui)
- Clerk auth integration (sign-in, roles, route protection)
- Unified type system (types/, Zod schemas, StageTemplate)
- Repository abstraction + localStorage implementation
- Seed data transformer (PIC PORTFOLIO_DATA → Project[])
- App shell (sidebar, header, health strip, routing)
- Settings page skeleton

### Phase 2: Core Views (Week 2-3)
- Dashboard view (portfolio stats, funding chart, trend badges, KPI bars)
- Pipeline view (Kanban + Grid toggle, project cards, filters, sort-by-ECV)
- Project detail drawer (6 tabs)
- Risk & Compliance view (unified risk matrix + KPI tracking)

### Phase 3: PRISM Integration (Week 3-4)
- PRISM drawer component (criteria scoring, financials, ECV calc engine)
- Individual + Group evaluation modes with debate zone detection
- Scenario management (create, clone, compare)
- Comparison matrix (radar chart + ECV table for multi-select)
- Launch from project detail, pipeline multi-select, idea cards

### Phase 4: Governance & Reference (Week 4-5)
- Governance view (leadership, advisory council, reporting calendar)
- Partners view (ecosystem map with logos)
- Reference views (Timeline, Infrastructure, Funding Sources)
- Ideas pipeline (submission with attribution, lightweight PRISM scoring, promote to project)

### Phase 5: Polish & AI (Week 5-6)
- Build-your-own report export with presets
- BYOK AI provider settings + OpenAI-compatible integration
- AI placeholders activated: next-steps, PRISM analysis, idea triage, portfolio insights
- Dark mode + responsive design
- Performance optimization (lazy loading, server components for read-heavy views)
- Deploy to Vercel

### Deferred to v2
- CSV import/export
- My Work view (personal task dashboard)
- Resources view (FTE allocation)
- Strategy alignment (strategic goals)
- Roadmap (Gantt timeline)
- External idea submission form (public link)
- Turso migration (server-side persistence)

---

## Source App Feature Mapping

| Feature | Source | Target | Phase |
|-|-|-|-|
| Portfolio overview stats | PIC | Dashboard | 2 |
| Funding donut chart | PIC | Dashboard | 2 |
| Trend badges (vs prior quarter) | PIC | Dashboard | 2 |
| Health strip indicators | PIC | App shell | 1 |
| Stage-gate Kanban | InnovationOS | Pipeline | 2 |
| Grid view with filters | InnovationOS | Pipeline | 2 |
| Project detail (tasks/risks/milestones) | InnovationOS | Detail drawer | 2 |
| Gate review workflow | InnovationOS | Detail drawer | 2 |
| Configurable stage templates | New | Settings + Pipeline | 1 |
| PRISM 7-criteria scoring | AI-PRISM | PRISM drawer | 3 |
| Multi-rater + debate zones | AI-PRISM | PRISM drawer | 3 |
| ECV/NPV financial model | AI-PRISM | PRISM drawer | 3 |
| Scenario branching | AI-PRISM | PRISM drawer | 3 |
| PRISM comparison matrix | New | Pipeline multi-select | 3 |
| Unified risk matrix (5×5) | PIC + InnovationOS | Risk & Compliance | 2 |
| KPI vs 2031 targets | PIC | Risk & Compliance | 2 |
| Governance transparency | PIC | Governance | 4 |
| Partner ecosystem map | PIC | Partners | 4 |
| Timeline (2022-2031) | PIC | Reference | 4 |
| Infrastructure specs | PIC | Reference | 4 |
| Ideas with attribution | InnovationOS + New | Ideas | 4 |
| Build-your-own report | PIC + New | Report modal | 5 |
| BYOK AI integration | InnovationOS + AI-PRISM | Settings + Placeholders | 5 |
| Clerk auth (3 roles) | New | App-wide | 1 |
| Settings page + inline shortcuts | New | /settings | 1 |

---

## Approved: 2026-03-13
