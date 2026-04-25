# Navigation Architecture — PIC InnovationOS

> **Historical document — describes the legacy PIC InnovationOS navigation.**
> PrismOS routes are different: `/dashboard /pipeline /portfolio /scenarios /ideas /methodology /settings`
> (plus `/sign-in /sign-up /auth/mfa-setup` from Phase 4 Better Auth). The Health Strip and PIC-specific
> sidebar items below (Risk / Impact / Revenue / Workforce / IP / Assets / Reports) are NOT present in
> PrismOS.

## Layout

```
┌─────────────────────────────────────────────────────┐
│  Header: App title, search, theme toggle, user      │
├──────────┬──────────────────────────────────────────┤
│          │                                          │
│ Sidebar  │  Main content area                       │
│ (collaps-│                                          │
│  ible)   │  Route-based views render here           │
│          │                                          │
│ Primary: │  Project detail opens as a slide-over    │
│ Dashboard│  drawer on the right side                │
│ Pipeline │                                          │
│ Risk     │  PRISM evaluation opens as a full-height │
│ Impact   │  drawer overlaying main content          │
│ Revenue  │                                          │
│ Govern.  │                                          │
│ Reports  │                                          │
│ Partners │                                          │
│          │                                          │
│ Ref:     │                                          │
│ Timeline │                                          │
│ Infra    │                                          │
│ Funding  │                                          │
│  Pipeline│  (ADR-020: grant opportunity pipeline)    │
│ Workforce│                                          │
│ IP       │                                          │
│ Assets   │                                          │
│ Ideas    │                                          │
│ Settings │                                          │
├──────────┴──────────────────────────────────────────┤
│  Health Strip: Funding ✓ | Portfolio ✓ | Jobs ⚠ |   │
│  (sticky below header, clickable indicators)        │
└─────────────────────────────────────────────────────┘
```

## Routes

```
/                          → redirect to /dashboard
/dashboard                 → Portfolio Dashboard (overview stats, charts, trends)
/pipeline                  → Pipeline view (Kanban or Grid toggle)
/pipeline?filter=tech-hub  → Pipeline filtered by funding source
/risk                      → Risk & Compliance (risk matrix + KPI tracking)
/impact                    → Impact ledger and roll-ups (ADR-022)
/revenue                   → Membership & revenue tracker (ADR-024)
/governance                → Governance (leadership, advisory, calendar)
/reports                   → Report builder and printable preview
/partners                  → Partner Ecosystem
/timeline                  → Timeline (2022-2031 milestones)
/infrastructure            → Infrastructure (pilot facility)
/funding                   → Funding Sources (detailed breakdown of confirmed awards)
/funding/pipeline          → Funding Pipeline (grant opportunities — Kanban by stage, ADR-020)
/workforce                 → Workforce placements and university breakdown (ADR-028)
/ip                        → IP disclosure and Bayh-Dole registry (ADR-034)
/assets                    → Regional asset directory (ADR-035)
/ideas                     → Ideas pipeline (submission + scoring)
/settings                  → AI provider config, user/role management
```

## PRISM Launcher Contexts

PRISM is NOT a route. It's a drawer/modal launched from:

1. **Project detail drawer** → "Run Evaluation" button
   - Opens PRISM scoped to that single project
   - Saves evaluation to `project.evaluations[]`

2. **Pipeline view** → select 2+ projects → "Compare (PRISM)" toolbar action
   - Opens PRISM in comparison mode
   - Shows side-by-side ECV scores
   - Helps prioritize resource allocation

3. **Ideas view** → idea card → "Score Idea" button
   - Opens lightweight PRISM (criteria scoring only, skip financials)
   - Saves evaluation to `idea.evaluation`
   - Informs promote/decline decision

## Project Detail Drawer

Opens from any project card (Pipeline, Dashboard, Risk matrix hover).
Slide-over from right, ~60% viewport width.

Tabs:
- **Overview** — name, description, partner, funding, stage, sector, dates
- **Tasks & Milestones** — task list with assignees, milestone timeline
- **Risks** — project-level risks (feed into portfolio risk matrix)
- **Financials** — budget, revenue projections, cost tracking
- **Evaluations** — list of past PRISM evaluations with scores, "Run New" button
- **Activity** — audit log + threaded comments

## Health Strip

Persistent strip below header (carried from PIC Dashboard).
Shows portfolio-level status indicators:
- Funding: On Track ✓
- Portfolio: 18 active ✓
- Jobs: 0/2,400 ⚠
- Facility: Design phase ✓
- Data: 6 gaps ✕

Each indicator is clickable — navigates to the relevant view:

| Indicator | Click destination |
|-|-|
| Funding | `/funding` |
| Pipeline | `/funding/pipeline` (ADR-020: shows count of active opportunities) |
| Portfolio | `/pipeline` |
| Jobs | `/workforce` (workforce placements dashboard) |
| Facility | `/infrastructure` |
| Data | `/pipeline?filter=unknown` (projects with data gaps) |

## Mobile Behavior

- Sidebar collapses to hamburger menu
- Project detail drawer becomes full-screen
- PRISM drawer becomes full-screen
- Health strip scrolls horizontally
- Pipeline defaults to Grid (Kanban needs horizontal space)
