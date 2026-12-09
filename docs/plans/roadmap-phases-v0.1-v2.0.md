# PrismOS Roadmap

> Consolidated from research reports 15–19. Features ordered by phase, each with effort estimate (S = 1–3 days, M = 1–2 weeks, L = 1+ month) and source report.

---

## Phase 1: Cooper Demo Polish — Current (v0.1.x)

### Already Shipped

| Feature | Description |
|-|-|
| PRISM scoring engine | 7 criteria, 20 sub-factors, published Cooper weights. Discrete button groups (no sliders). Per-criterion accordion. |
| Ps lookup table | 16-point calibration from Cooper (2025). Disclaimer required in UI. Linear fallback available. |
| Gate-specific ECV | 5 formulas dispatched by `gateNumber`. Robo-Picker fixture as regression guard. |
| Productivity Index | ECV / resourcesRemaining (remaining investment, not total). |
| NPVI | New Product Vitality Index — % revenue from products launched in configurable lookback window. |
| Portfolio bubble chart | ECV vs. PI scatter, Recharts ScatterChart, bubble size = resources remaining. Gray-first, amber accent. |
| Strategic Buckets | Target vs. actual allocation by innovation type. Configurable targets in settings. |
| Pipeline grid view | Sortable, filterable table: Stage, Innovation Type, Status, TRL, PRISM, Ps, ECV, PI. |
| Project detail drawer | Summary, PRISM scoring, financials, cash flow, ECV formula reference, AI prompts tab. |
| Ideas pipeline | Separate Kanban for pre-Stage-Gate ideas. |
| Gate health metrics (lib) | `calculateGateHealth` in lib/portfolio-analytics.ts (kill rate, avg must-meet pass rate, gates-with-teeth flag). No dedicated dashboard component — surfaced via Phase2KpiCards + GateReviewForm. |
| Methodology Hub | 8 Cooper framework pages + 4 complementary frameworks with formulas and citations. |
| AI-PRISM prompt generation | LLM-ready prompts (PRISM eval, portfolio analysis, gate review) for copy-paste to any AI. |
| Guided tour | driver.js 5-step opt-in tour. EmptyStateActions on first visit. |
| Settings | Portfolio config, data management (export/import JSON + CSV), display (dark/light), about. |
| Demo data | Cooper case study projects pre-loaded. |
| PWA manifest + SEO | Offline-capable, Open Graph, Twitter card, Vercel Analytics. |

### Quick Wins (Phase 1 completion) — Complete

All 7 quick wins shipped as of 2026-04-25. Test coverage added in the same accuracy pass.

| # | Feature | Status | Component(s) |
|-|-|-|-|
| 1 | Pipeline gridlock alert | **Shipped** — `Phase2KpiCards` "Pipeline Health" card, threshold-aware tone (ok/warning/critical) | `components/dashboard/Phase2KpiCards.tsx`, `lib/gridlock.ts` |
| 2 | Kill rate metric | **Shipped** — KPI card with Cooper benchmark hint (30-50% healthy) | `components/dashboard/Phase2KpiCards.tsx`, `lib/rd-metrics.ts` (`calculateKillRate`) |
| 3 | Hit rate metric | **Shipped** — KPI card; em-dash when no post-launch reviews | `components/dashboard/Phase2KpiCards.tsx`, `lib/rd-metrics.ts` (`calculateHitRate`), `lib/value-realization.ts` |
| 4 | Portfolio-on-a-Page table | **Shipped** — Pipeline-page view: projects as rows, stages as columns, killed projects under "Discontinued" sub-header | `components/pipeline/PortfolioOnAPageView.tsx` |
| 5 | Fuzzy Pay-Off calculator | **Shipped** — Methodology Hub "Try it" calculator (pessimistic/most-likely/optimistic NPV → ROV) | `components/methodology/calculators/FuzzyPayoffCalculator.tsx` |
| 6 | Stage-gated canvas fields | **Shipped 2026-04-25 (B-1 + B-1.5)** — all 4 variants supported (Full / Lite / XPress / TD). Per-field warnings on `ProjectCanvas`, pre-decision banner on `GateReviewForm`, ambient badge on `ProjectDetailView`. Variant gate tables are PrismOS interpretations of Cooper's compression scheme (not Cooper-published per-variant tables). | `components/prism/canvas-validation.ts`, `components/prism/ProjectCanvas.tsx` |
| 7 | On-time gate rate | **Shipped** — KPI card; em-dash when insufficient gate-date data; tone bands (>60% emerald, 40-60% amber, <40% rose) | `components/dashboard/Phase2KpiCards.tsx`, `lib/rd-metrics.ts` (`calculateOnTimeGateRate`) |

---

## Phase 2: Portfolio Analytics (v0.2.x)

> **Status (2026-04-25): Phase 2 — Complete.** All 7 batches shipped (B-1, B-1.5, B-2, B-3, B-4, B-5, B-6, B-7). Released as **v0.2.0**. See `CHANGELOG.md` + `RELEASE_NOTES.md`.

| Feature | Description | Source | Effort |
|-|-|-|-|
| Time-to-market tracker | **Shipped (B-3, 2026-04-25)** — `lib/time-to-market.ts` + `TtmTimelineBar` (per-project, in `ProjectDetailView`) + Median TTM KPI on dashboard. Slippage callouts (early/late vs target). | R17 §1 | M |
| Newness / Risk Matrix | **Shipped (B-3, 2026-04-25)** — `lib/newness-matrix.ts` + `components/portfolio/NewnessRiskMatrix.tsx` on the Portfolio page. 3×3 SVG grid, bubble size = resourcesRemaining, distribution legend. | R15 §Q1, §Medium #1 | M |
| Budget variance tracking | **Shipped** — `actualCostByStage` vs `plannedCostByStage` per stage. `BudgetVarianceCard` with color+icon variance badge in `ProjectDetailView`. Lib: `lib/budget-variance.ts`. | R17 §1 | S |
| R&D Intensity metric | R&D spend / revenue as a portfolio-level KPI. Benchmarkable against industry peers. Requires portfolio-level revenue input in settings. | R17 §1 | S |
| Stage-gated canvas fields | **Shipped 2026-04-25 (B-1 + B-1.5)** — all 4 variants. See Phase 1 quick win #6. | R18 §4 | M |
| Gate review formal workflow | **Shipped (B-4, 2026-04-25)** — `GateReviewForm` + `GateReviewHistory`. Go/Kill/Hold/Recycle decisions, default per-gate deliverables checklist, attendees with per-person sign-off, rationale (min 20 chars), meeting minutes. History shows newest-first timeline with deliverables-progress + sign-off badges. **Deferred to B-4.5**: overdue-review detection (needs `scheduledDate` field — schema migration). | R15 §Q4 | M |
| NPPM KPI dashboard panel | **Partially shipped (B-2, 2026-04-25)** — `Phase2KpiCards` now includes Pipeline Health, Kill Rate, Hit Rate, On-Time Gate Rate, Pipeline Balance, NPVI. **Deferred**: resource fit score (needs Phase 4 FTE infra) and trend sparklines (needs historical metric snapshots). | R15 §Medium #4 | M |
| Product roadmap timeline | **Shipped (B-5, 2026-04-25)** — `components/portfolio/ProductRoadmapTimeline.tsx` SVG Gantt on Portfolio page. Bars: createdAt → actual/target launch, color-coded by innovationType (used as proxy until `strategicArena` exists). Quarter headers + tooltips. | R15 §Medium #2 | M |
| Project Charter template | **Shipped (B-5, 2026-04-25)** — `ProjectCharterCard` on ProjectDetailView with 7 PDMA sections, debounced auto-save, "Download HTML" export via `lib/charter-export.ts` (XSS-safe). | R15 §Medium #3 | M |
| RDP / NPM conversion metrics | McKinsey: RDP = new product sales / R&D spend. NPM = gross margin % / new product sales %. Both require portfolio-level financial inputs. | R17 §1 | S |

---

> **Note:** Phases 4-5 are directional vision items. Detailed specifications and implementation prompts will be written when each phase begins. The feature lists below are aspirational, not committed.

## Phase 3: Valuation Models (v0.3.x) — Shipped

| Feature | Description | Source | Status |
|-|-|-|-|
| Fuzzy Pay-Off as full project valuation | FPOM tab in financial modeling view. Triangle viz, ROV, success factor, possibilistic mean, uncertainty flags. Persisted on `ProjectFinancials.fuzzyPayoff`. | R16 §4 | **Shipped** |
| Scenario planning / portfolio optimizer | `/scenarios` page. Project checklist, greedy-by-PI optimizer with fill pass, live KPI cards, innovation balance chart, delta badges, saved scenarios. | R19 §3.2 | **Shipped** |
| Monte Carlo simulation for ECV uncertainty | MC tab with triangular/uniform distribution config per probability, 10K-iteration simulation, Recharts histogram with P10/P50/P90, summary stats. Stored as `ProjectFinancials.monteCarlo`. | R16 §3 | **Shipped** |
| Value realization tracking (post-launch) | Post-launch review form (projected vs actual revenue/cost/timeline), variance cards, lessons learned, team accountability. Portfolio dashboard with hit rate, avg variances. Cross-slice project flag propagation. | R15 §Q4 #5 | **Shipped** |
| Cross-project synergy matrix | Tag projects as "builds on" / "shares IP with" another project. Adjacency matrix heatmap or force-directed graph. | R15 §Medium #5 | Deferred to Phase 4 |
| BCG product portfolio grid | Post-launch products plotted on market growth rate × relative market share. Stars, Cash Cows, Question Marks, Dogs. | R15 §Medium #6 | Deferred to Phase 4 |

---

## Phase 4: Enterprise Features (v1.0)

| Feature | Description | Source | Effort |
|-|-|-|-|
| Database + Auth (Better Auth + Drizzle) | SQLite persistence via Drizzle ORM + libsql, Better Auth (passkeys, TOTP 2FA), invite-only sign-up, DAL with API route intermediaries, Docker self-hosting with Caddy TLS. Replaces previously planned Clerk + raw Turso direction. | R15 §Roadmap #1, spec | **Experimental**: one account per deployment (invites not built), Docker image broken (`docs/self-hosting.md`) |
| Resource allocation dashboard | Capacity planning: researcher FTEs × project resource demand. Pipeline gridlock becomes quantitative. Time-bucket tracking (project work / customer support / admin / exploratory) per ECP (2024) best practices. Strategic bucket targets vs. actual researcher time. | R17 §3, R19 §3.1 | L |
| Technology roadmap view | Product Innovation Strategy view: planned projects by strategic arena on a 3–5 year timeline. PDMA calls this the #1 business-level success driver. Requires `strategicArena` and `targetLaunchDate` (both already in data model). | R15 §Q1 | M |
| Multi-portfolio management | Corporate → Business Unit → Portfolio hierarchy. Each portfolio has its own Strategic Buckets targets, resource pools, and gate criteria. Maps to Markham's 5-level governance model (PDMA Ch. 8). | R15 §Roadmap #1 | L |
| Real-time collaborative gate reviews | Multiple reviewers score simultaneously. Live aggregate PRISM score. Facilitator controls scoring reveal (blind scoring before reveal to avoid anchoring). WebSockets or polling. | R15 §Roadmap — | L |
| API for external integrations | REST or GraphQL API for project data. Enables Jira, Salesforce, SAP connectors. Webhook for gate decisions. Required for enterprise adoption — Planview/Accolade win on integration depth. | R19 §3.4 | L |
| Investment decision flowchart | Separate investment decisions from gate decisions (PDMA Ch. 8 §8.2.3). Projects pass gates (team-level) AND receive investment authorizations (board-level). Two parallel tracks, different approvers, Investment Case document template per decision. | R15 §Roadmap #3 | L |

---

## Phase 5: Platform (v2.0)

> **Update 2026-04-26:** Portfolio Optimization Tier 1 (MILP via YALPS) shipped as v0.3.0 — see `docs/plans/2026-04-26-portfolio-optimization-design.md`. Cooper-extending framing locked: greedy-by-PI remains the practitioner default; MILP is opt-in for budget + bucket + mutex + prerequisite cases.
>
> **Update 2026-04-26 (v0.4.0):** Projected NPVI shipped as a new dashboard KPI — forward-looking companion to the Cooper-published historical NPVI metric. `[PrismOS-original]` extension; uses `targetLaunchDate` (or fallback `projectedGateDates['5']`) per active project. Daily-dashboard relevance won over the alternative Tier 2 NSGA-II Pareto path, which had higher novelty but uncertain daily-use payoff per the round-4 critique pre-mortem.
>
> **Tier 2 (NSGA-II Pareto)** plan is frozen at v5 (`docs/plans/2026-04-26-portfolio-optimization-tier2-design.md`) but **de-prioritized** until usage signal warrants the investment. Tier 3 (stochastic SAA+CVaR) remains deferred indefinitely.

| Feature | Description | Source | Effort |
|-|-|-|-|
| Plugin system for custom scoring models | Replace default PRISM criteria/weights with organization-specific models. Plugin API: `registerScoringModel(id, criteria[], weights[])`. Enables domain-specific variants (pharma, hardware, software) without forking. | R19 §3 — | L |
| External idea submission portal | Public-facing URL for submitting ideas. Campaign management (open/close windows). Voting, commenting, sponsor assignment. First-stage triage before Ideas Pipeline. Addresses gap vs. Brightidea/HYPE. | R19 §3.3 | L |
| Trend scanning / foresight radar integration | Monitor external signals (patents, publications, startup funding, competitor moves). Flag portfolio drift against market trends. Most defensible long-term differentiator for ITONICS — the only competitor with a real foresight module. PrismOS version: API integrations with Google Patents, PubMed, Crunchbase, and a configurable signal watchlist. | R19 §3.5 | L |
| Enterprise SSO, audit logs, compliance | SAML/OIDC SSO for enterprise IdP (Okta, Azure AD). Immutable audit log for all gate decisions, score changes, and financial edits. ISO 56002 alignment documentation. Prerequisite for regulated industries (pharma, aerospace, defense). | R19 §3 — | L |
| Three-portfolio model (PDMA formal separation) | Formal separation of Innovation Portfolio (ideas), NPD Portfolio (active projects), and Product Portfolio (launched). Promotion workflow: Idea → Concept → Project → Product. Implements PDMA Ch. 7 §7.2.2 taxonomy. | R15 §Roadmap #4 | L |

---

## Notes

- Effort key: **S** = 1–3 days, **M** = 1–2 weeks, **L** = 1+ month
- Source key: R15 = `15-pdma-handbook-insights.md`, R16 = `16-fuzzy-payoff-analysis.md`, R17 = `17-rd-metrics-iso56000.md`, R18 = `18-project-canvas-tools.md`, R19 = `19-competitive-landscape-2026.md`
- Phases 1–2 constitute the v0.x demo and open-source launch series
- Phase 4 uses Better Auth + Drizzle/libsql (replacing previously planned Clerk + Turso)
- Phase 5 is a platform play — deferred until there is an active user community to validate demand
