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
| Gate health dashboard | Gate criteria status across all active projects. |
| Methodology Hub | 8 Cooper framework pages + 4 complementary frameworks with formulas and citations. |
| AI-PRISM prompt generation | LLM-ready prompts (PRISM eval, portfolio analysis, gate review) for copy-paste to any AI. |
| Guided tour | driver.js 5-step opt-in tour. EmptyStateActions on first visit. |
| Settings | Portfolio config, data management (export/import JSON + CSV), display (dark/light), about. |
| Demo data | Cooper case study projects pre-loaded. |
| PWA manifest + SEO | Offline-capable, Open Graph, Twitter card, Vercel Analytics. |

### Remaining Quick Wins (Phase 1 completion)

| # | Feature | Description | Source | Effort |
|-|-|-|-|-|
| 1 | Pipeline gridlock alert | Compute `activeProjects > resourceCapacityThreshold`. Surface warning badge on Portfolio Dashboard: "Pipeline at risk: X projects." User-configurable threshold. | R15 §Quick Wins #1 | S |
| 2 | Kill rate metric | % of projects killed at each gate vs. advanced. Cooper documents that best performers have higher kill rates at early gates. Computed from pipeline data, shown on gate health dashboard. | R15 §Q3 | S |
| 3 | Hit rate metric | % of launched projects meeting financial objectives. Requires `postLaunchReviewComplete` flag + outcome field. Surface as KPI card on dashboard. | R17 §1 | S |
| 4 | Portfolio-on-a-Page table | New view on Pipeline page: projects as rows, stages as columns, cells = date project entered that stage. Exec communication value for near-zero dev cost. | R15 §Quick Wins #3 | S |
| 5 | Fuzzy Pay-Off calculator | Standalone calculator: pessimistic/most-likely/optimistic NPV → ROV + success factor (% positive outcomes). Complementary to ECV, not a replacement. Add as a Methodology Hub "Try it" target. | R16 §3–4 | M |
| 6 | Stage-gated canvas fields | Canvas fields required at each gate vary by gate number. Gate 1 (Idea Screen): name + purpose. Gate 2+: add scope and success criteria. Gate 3+: add technical approach, constraints, risks. Enforce via form validation. | R18 §4 | M |
| 7 | On-time gate rate | % of projects that reached each gate by their projected date. Requires `projectedGateDates` (Phase 2 planned) field per project. Surface as KPI card and trend sparkline. | R17 §1 | S |

---

## Phase 2: Portfolio Analytics (v0.2.x)

| Feature | Description | Source | Effort |
|-|-|-|-|
| Time-to-market tracker | `targetLaunchDate` vs. `actualLaunchDate` (Phase 2 planned) per project. TTM KPI card (actual vs. reference). Best-in-class benchmark (Cooper: top firms 40% faster). | R17 §1 | M |
| Newness / Risk Matrix | 3×3 grid: Technology Newness × Market Newness (Roberts & Berry 1985). Color-coded risk zones (Low → Very High). Bubble size = resource requirement. Uses `technologyNewness` + `marketNewness` fields. Rendered with Recharts ScatterChart. | R15 §Q1, §Medium #1 | M |
| Budget variance tracking | `actualCostByStage (Phase 2 planned)` vs. `plannedCostByStage (Phase 2 planned)` per stage. Variance KPI card + per-project badge. Cooper documents budget overruns as a leading kill signal. | R17 §1 | S |
| R&D Intensity metric | R&D spend / revenue as a portfolio-level KPI. Benchmarkable against industry peers. Requires portfolio-level revenue input in settings. | R17 §1 | S |
| Stage-gated canvas fields | (see Phase 1 quick win #6 — promoted if not shipped in Phase 1) | R18 §4 | M |
| Gate review formal workflow | Gate minutes, required deliverables checklist per gate, reviewer sign-off fields. Go/Kill recommendation with explicit rationale field. Auto-generate gate summary document. | R15 §Q4 | M |
| NPPM KPI dashboard panel | Portfolio Health panel: (a) % projects on time, (b) pipeline balance score, (c) resource fit score, (d) NPVI. Four numbers, four trend sparklines. | R15 §Medium #4 | M |
| Product roadmap timeline | Gantt-style view: X = quarters, Y = strategic arena. Each project shown as a bar from current stage to projected launch. Requires `targetLaunchDate` + `strategicArena`. Recharts BarChart or lightweight SVG. | R15 §Medium #2 | M |
| Project Charter template | "Charter" tab in project detail. Sections: Market Problem, Target Segment, Proposed Solution, Value Proposition, Estimated Resources, Path to Market, H/S/E notes. Exportable as formatted HTML. Maps to PDMA Ch. 8 Investment Case deliverable. | R15 §Medium #3 | M |
| RDP / NPM conversion metrics | McKinsey: RDP = new product sales / R&D spend. NPM = gross margin % / new product sales %. Both require portfolio-level financial inputs. | R17 §1 | S |

---

> **Note:** Phases 3-5 are directional vision items. Detailed specifications and implementation prompts will be written when each phase begins. The feature lists below are aspirational, not committed.

## Phase 3: Valuation Models (v0.3.x)

| Feature | Description | Source | Effort |
|-|-|-|-|
| Fuzzy Pay-Off as full project valuation | Promote Fuzzy Pay-Off Method (Phase 1 quick win) to a full project valuation tab alongside ECV. Show ROV + possibilistic mean + success factor. When both ECV and FPOM are computed, show a combined view: ECV for gate-specific ranking, FPOM for uncertainty characterization. Wide fuzzy distribution = high uncertainty flag even at same ECV. | R16 §4 | M |
| Scenario planning / portfolio optimizer | "What portfolio maximizes ECV within resource constraints?" Solve via LP or simple greedy ranking. Input: resource capacity constraint. Output: optimal project subset with aggregate ECV + PI. Scenarios: optimistic / base / pessimistic (links to FPOM scenarios). | R19 §3.2 | L |
| Monte Carlo simulation for ECV uncertainty | Run N simulations sampling Ps/Pc/Pt from configured distributions (uniform or triangular). Output: ECV distribution histogram + P10/P50/P90. Addresses Cooper's acknowledged weakness that single-point probability estimates at Gate 1–2 are unreliable. | R16 §3 ECV Weaknesses | L |
| Value realization tracking (post-launch) | Post-launch review module. Structured template: actuals vs. Investment Case, lessons learned, team accountability audit ("Did the team deliver what they promised?"). Feeds back into future PRISM scoring weight calibration. Appears in Stage-Gate diagram (PDMA Fig. 1.2) but absent from PrismOS. | R15 §Q4 #5 | L |
| Cross-project synergy matrix | Tag projects as "builds on" / "shares IP with" another project. Adjacency matrix heatmap or force-directed graph. Surfaces portfolio interdependencies invisible to bubble charts. | R15 §Medium #5 | M |
| BCG product portfolio grid | Post-launch products (not projects) plotted on market growth rate (Y) × relative market share (X). Stars, Cash Cows, Question Marks, Dogs. Requires `Product` entity type distinct from `Project`. | R15 §Medium #6 | L |

---

## Phase 4: Enterprise Features (v1.0)

| Feature | Description | Source | Effort |
|-|-|-|-|
| Multi-user auth (Clerk) | Org-level accounts, user roles (Portfolio Board / PLMT / PMT / Execution). Free tier: 10K MAU. Repo abstraction already has Turso path wired — auth is the remaining unlock. | R15 §Roadmap #1, spec | L |
| Resource allocation dashboard | Capacity planning: researcher FTEs × project resource demand. Pipeline gridlock becomes quantitative. Time-bucket tracking (project work / customer support / admin / exploratory) per ECP (2024) best practices. Strategic bucket targets vs. actual researcher time. | R17 §3, R19 §3.1 | L |
| Technology roadmap view | Product Innovation Strategy view: planned projects by strategic arena on a 3–5 year timeline. PDMA calls this the #1 business-level success driver. Requires `strategicArena` and `targetLaunchDate` (both already in data model). | R15 §Q1 | M |
| Multi-portfolio management | Corporate → Business Unit → Portfolio hierarchy. Each portfolio has its own Strategic Buckets targets, resource pools, and gate criteria. Maps to Markham's 5-level governance model (PDMA Ch. 8). | R15 §Roadmap #1 | L |
| Real-time collaborative gate reviews | Multiple reviewers score simultaneously. Live aggregate PRISM score. Facilitator controls scoring reveal (blind scoring before reveal to avoid anchoring). WebSockets or polling. | R15 §Roadmap — | L |
| API for external integrations | REST or GraphQL API for project data. Enables Jira, Salesforce, SAP connectors. Webhook for gate decisions. Required for enterprise adoption — Planview/Accolade win on integration depth. | R19 §3.4 | L |
| Investment decision flowchart | Separate investment decisions from gate decisions (PDMA Ch. 8 §8.2.3). Projects pass gates (team-level) AND receive investment authorizations (board-level). Two parallel tracks, different approvers, Investment Case document template per decision. | R15 §Roadmap #3 | L |

---

## Phase 5: Platform (v2.0)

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
- Phases 3–4 require the Turso + Clerk infrastructure already stubbed in the repo abstraction
- Phase 5 is a platform play — deferred until there is an active user community to validate demand
