# PDMA Handbook of Innovation and New Product Development (4th Ed., 2023) — PrismOS Insights

> **Source**: Bstieler & Noble (eds.), *The PDMA Handbook of Innovation and New Product Development*, 4th Ed., Wiley, 2023.
> **Chapters read**: 1 (Cooper — success drivers), 2 (Mugge & Markham — innovation management framework), 7 (van der Bij & Huizingh — portfolio management), 8 (Markham — portfolio management framework / politics of process), plus full TOC and introduction.
> **Date**: 2026-03-26 | **Status**: Complete

---

## Gaps by Question

### Q1: Frameworks PDMA Recommends That PrismOS Doesn't Yet Have

| Framework | PDMA Source | Gap Description |
|-|-|-|
| Product Innovation Strategy (roadmap + strategic arenas) | Ch. 1 §1.4.1 | PDMA calls this the #1 business-level success driver. PrismOS has Strategic Buckets (resource allocation) but no *product roadmap* view — a timeline of planned projects showing where the portfolio is headed. |
| Newness/Familiarity Risk Matrix | Ch. 1 Fig. 1.4 | 3×3 grid of Technology Newness vs. Market Newness showing risk zones (Low → Very High). Visual tool for portfolio risk assessment. PrismOS has no per-project "step-out risk" visualization. |
| "Portfolio on a Page" | Ch. 8 §8.2.7 | One-page view: columns = stages/phases, rows = projects, cells = date each project entered that phase. Gives executives a full-portfolio scan in seconds. Not in PrismOS. |
| Innovation Portfolio vs. NPD Portfolio distinction | Ch. 7 §7.2.2 | PDMA formally separates: (a) *Innovation Portfolio* = ideas/concepts not yet resourced, (b) *NPD Portfolio* = active development projects, (c) *Product Portfolio* = launched offerings. PrismOS blends (a) and (b) in the Ideas Pipeline without formal conceptual separation. |
| Portfolio Governance Structure (5-level) | Ch. 8 §8.2.1 | Corporate Governance → Portfolio Board → PLMT → PMT → Execution Teams. Defines decision rights (proposer/disposer) at each level. PrismOS has no governance role model. |
| Portfolio Planning Cadence | Ch. 8 §8.2.4 | Annual calendar of portfolio review activities with swim lanes by function. Quarterly Portfolio Review (QPR) rhythm. Not addressed in PrismOS. |
| Investment Case / Project Charter documents | Ch. 8 §8.2.7 | Formal one-page charter and investment case templates as structured gating documents. PrismOS captures scores and financials but has no charter template or investment case output document. |
| Pipeline Gridlock indicator | Ch. 1 §1.5.2 | Explicit metric for detecting when portfolio has too many active projects for available resources. Not computed in PrismOS. |
| Agile-Stage-Gate Hybrid Model | Ch. 1 §1.5.4 | Sprints within stages, sprint retrospectives, Product Owner role. Referenced in spec but not modeled as a distinct process variant beyond the Agile ECV formula. |
| Sustainability/Green Innovation scoring | Ch. 1 §1.4.2 | ESG/green orientation as an explicit portfolio criterion. PrismOS EF criterion touches regulatory/sustainability but doesn't score green innovation specifically. |

---

### Q2: Portfolio Scoring Models Beyond PRISM/ECV

| Model | PDMA Description | PrismOS Status |
|-|-|-|
| BCG Growth-Share Matrix | Ch. 7 §7.2.2: Stars, Cash Cows, Question Marks, Dogs — applied to *product portfolio* (post-launch) | Not present. Relevant for tracking what happens *after* projects launch. |
| Risk-Incremental vs. Radical Balance Matrix | Ch. 7 §7.3.2: matrix of incremental vs. radical innovations × risk level, used as portfolio balance indicator | Not present as a standalone visualization. Strategic Buckets covers some of this but not with risk axis. |
| Project Synergy Score | Ch. 7 §7.3.2: "synergy among projects" — projects that can build on each other's learnings rated explicitly | Not in PrismOS. PRISM scores individual projects; no cross-project synergy metric. |
| NPPM Success Criteria (6 dedicated metrics) | Ch. 7 §7.4: cycle time vs. plan, market acceptance, revenue % from products launched in past 3 years, plus 3 NPPM-specific metrics: portfolio balance score, resource fit score, distribution of projects over funnel stages | Partially present. PrismOS has NPVI (revenue %) but not balance score, resource fit score, or funnel distribution metric. |
| Innovation Portfolio Architecture (Mathews 2010/2011) | Ch. 7 references: attribute-based portfolio valuation | Not in PrismOS. |
| Familiarity Matrix (Roberts & Berry 1985) | Ch. 1 §1.4.3: new-to-firm vs. base markets plotted against new-to-firm vs. base technology | Not in PrismOS. Complementary to Strategic Buckets for risk profiling. |

---

### Q3: Innovation Metrics and KPIs Missing from PrismOS

Based on Ch. 1 Tables 1.1–1.3 and Ch. 7 §7.4:

| Metric | PDMA Basis | Missing From |
|-|-|-|
| % new product sales from past 3 years | Cooper benchmark: best firms >50%, top tech firms >60% | PrismOS has NPVI but not this exact formulation |
| % projects meeting financial objectives | Cooper §1.1.1: only 44% of NP projects achieve financial goals | No benchmark comparison in PrismOS |
| % projects launched on time | Cooper §1.1.1: only 44% on time | No time-to-market tracking |
| NPD Productivity (new product sales per R&D dollar) | Ch. 1 §1.4: top 25% firms realize 12× productivity of bottom 25% | No R&D efficiency metric |
| Pipeline gridlock index | Ch. 1 §1.5.2: "too many projects for resources" detection | Not computed |
| Portfolio balance score | Ch. 7 §7.4: balance across short/long term, incremental/radical, high/low risk | Not computed |
| Resource fit score | Ch. 7 Table 7.2: right number of projects given available resources | Not computed |
| Distribution of projects over funnel stages | Ch. 7 §7.4: % of projects in each Stage-Gate stage | Not tracked as KPI |
| Post-launch review results | Ch. 1 §1.4.6: accountability metric — did team deliver on promises? | No post-launch review module |
| Team expectation score | Ch. 1 §1.3.10: "Galatea effect" — team confidence predicts success | Novel; not in PrismOS |
| IP/patent activity per project | Ch. 1 §1.4.3: leverage of IP as core competency criterion | No IP tracking field |
| VoC activity score per project | Ch. 1 §1.3.2: qualitative measure of customer research intensity | No VoC activity log |

---

### Q4: Stage-Gate Process Improvements and Best Practices

Key insights from Ch. 1 §1.5.1 and Ch. 8:

1. **Scalable Stage-Gate variants** — PDMA explicitly calls for Lite, XPress, and Technology Development variants (Ch. 1 §1.5.1). PrismOS spec references these as `processVariant` but the Methodology Hub should document all four with distinct gate criteria. *Already partially in PrismOS but needs content in Methodology Hub.*

2. **Front-end loading is the game** — "The game is won or lost in the first five plays" (Stages 1–2). PDMA recommends explicitly tracking: preliminary market assessment, preliminary technical assessment, detailed market study, detailed technical assessment, and business/financial analysis as *deliverables* at each front-end stage. PrismOS gate criteria could map these explicitly.

3. **Build-Test-Feedback-Revise cycles within stages** — PDMA recommends 3–4.5 product versions shown to customers per project across Development and Validation stages. PrismOS has no iteration counter or customer test log per project.

4. **Tough gates require explicit kill criteria** — Ch. 8 §8.2: a gate must have pre-agreed, visible Go/Kill criteria that *all* stakeholders see. The "Portfolio on a Page" document makes this transparent. PrismOS gates have must-meet/should-meet criteria but no formal kill-criteria documentation visible to all.

5. **Investment Flowchart vs. Stage-Gate distinction** — Ch. 8 §8.2.3 makes a critical distinction: investment decisions (Portfolio Board) are *separate* from development gates (project teams). A project can pass a gate without getting more budget; it needs a separate investment decision. PrismOS blends these — gates approve continuation but don't model separate budget authorization.

6. **Product definition lock** — PDMA emphasizes sharp, fact-based product definition before Stage 3 Development as one of the highest-impact practices (Ch. 1 §1.3.4). A "Product Definition Score" (scope clarity, spec stability) could be surfaced as a leading indicator at Gate 3.

7. **Post-Launch Review** — explicitly called out in Ch. 1 §1.4.6 as an accountability mechanism. Appears in the Stage-Gate diagram (Fig. 1.2) but PrismOS has no post-launch phase or review module.

---

### Q5: Data Visualization and Reporting Recommendations

From Ch. 8 §8.2.7 and Ch. 7 §7.4:

| Visualization | PDMA Recommendation | PrismOS Status |
|-|-|-|
| **Portfolio on a Page** | Matrix: columns = phases, rows = projects, cell = date entered phase. One-page executive view. | Not present |
| **Bubble chart (risk-reward)** | Projects as bubbles, X = financial attractiveness, Y = technical feasibility, bubble size = resource requirement | Partially present (bubble chart exists, but exact axes not confirmed as risk-reward) |
| **Familiarity/Risk grid** | 3×3: Technology Newness × Market Newness, color-coded risk zones | Not present |
| **Funnel distribution chart** | Bar chart: count (and resource %) of projects per Stage-Gate stage. Pipeline gridlock becomes visible. | Not present as dedicated view |
| **Quarterly Portfolio Report** | Standard format: activity measures + financial performance per product/project | Not present as a report template |
| **Product roadmap timeline** | Gantt-style view: planned products by strategic arena, 3–5 year horizon | Not present |
| **BCG-style product portfolio view** | Post-launch products on growth-share matrix | Not present (post-launch scope TBD) |

PDMA also recommends (Ch. 8 §8.2.7): "Keep paperwork to a minimum — but not below the minimum." Applied to PrismOS: reports and summaries should be auto-generated from existing data, not require manual entry.

---

## Classified by Effort

### Quick Wins (Simple Edits — 1–3 days each)

1. **Pipeline gridlock alert** — Add a computed metric: if `activeProjects > resourceCapacityThreshold`, surface a warning badge on the Portfolio Dashboard. Input: simple count + a user-configurable threshold. Output: "Pipeline at risk: X projects, ~Y FTEs needed."

2. **Funnel distribution bar** — Add a stacked bar or simple count breakdown on the Portfolio Dashboard showing how many projects are in each Stage-Gate stage. Recharts `BarChart` from existing data. Exposes pipeline imbalance at a glance.

3. **"Portfolio on a Page" table view** — Add a new view mode to the Pipeline page: table with projects as rows, stages as columns, cells showing the date the project entered that stage. Uses existing `stageHistory` or can be inferred from `currentGate + createdAt`. Enormous exec communication value for near-zero dev cost.

4. **Post-launch review flag** — Add a `postLaunchReviewDate` and `postLaunchReviewComplete: boolean` field to `Project`. Surface as a filter and a badge. No new page required initially — just data capture + dashboard indicator.

5. **VoC activity log (lightweight)** — Add a simple `vocActivities: VoCActivity[]` array to `Project` (activity type, date, participants, key findings). Dropdown for activity type: Customer Visit Team, Lead User Analysis, Focus Group, Ethnography, Concept Test, Field Trial. Surfaces as a timeline in the project detail drawer.

6. **Sustainability/ESG score field** — EF criterion already covers regulatory fit. Add an optional `sustainabilityScore` (1–10) field with a note linking to PDMA's sustainability guidance. Minimal data model change.

7. **Newness/Familiarity tagging** — Add two fields to `Project`: `technologyNewness: 'base' | 'familiar' | 'new'` and `marketNewness: 'base' | 'familiar' | 'new'`. These map to Roberts & Berry (1985) familiarity matrix axes. Simple dropdown selects in project edit form.

---

### Medium Effort (New Features — 1–2 weeks each)

1. **Newness/Risk Matrix view** — Visualize projects on a 3×3 grid (Technology Newness × Market Newness) with color-coded risk zones and bubble size = resource requirement. Uses `technologyNewness` and `marketNewness` fields from Quick Win #7. Rendered with Recharts ScatterChart (visx deferred to Phase 3).

2. **Product Roadmap timeline view** — Gantt-style view: X-axis = time (quarters), Y-axis = strategic arena/bucket, each project shown as a bar from current stage to projected launch date. Requires `targetLaunchDate` field and `strategicArena` (already in Strategic Buckets). Use Recharts BarChart or a simple custom SVG bar.

3. **Project Charter template** — Add a "Charter" tab to the project detail drawer (before Gate 1). Template sections: Market Problem, Target Segment, Proposed Solution, Unique Value Proposition, Estimated Resources, Path to Market, Health/Safety/Environmental notes. Output: printable/exportable one-page PDF or formatted HTML. Directly maps to PDMA Ch. 8 "Project Charters" deliverable.

4. **NPPM KPI dashboard panel** — Add a "Portfolio Health" panel to the Portfolio Dashboard with: (a) % projects launched on time (from `targetLaunchDate` vs. `actualLaunchDate` (Phase 2 planned)), (b) pipeline balance score (% of projects in each stage vs. ideal funnel shape), (c) resource fit score (active projects × average resource demand vs. configured capacity), (d) NPVI (already computed). Four numbers, four trend sparklines.

5. **Cross-project synergy matrix** — Allow users to tag projects as "builds on" or "shares IP with" another project. Render as a simple adjacency matrix heatmap or a force-directed graph. Surfaces hidden portfolio interdependencies that bubble charts miss.

6. **BCG product portfolio grid** — Post-launch view: products (not projects) plotted on market growth rate (Y) vs. relative market share (X), bubble size = revenue. Stars, Cash Cows, Question Marks, Dogs quadrants. Requires a `Product` entity type (distinct from `Project`) and basic market data fields.

7. **Build-Test-Feedback iteration log** — Within the project development stage, add an `iterations: Iteration[]` array tracking: build version, test type, customer feedback summary, result (proceed/pivot/persevere). Surfaces as a timeline in the PRISM/project detail area. Cooper recommends 3–4.5 iterations per project as a best practice benchmark.

---

### Roadmap Items (Major Additions — 1+ months each)

1. **Portfolio Governance Structure** — Model the five-level governance hierarchy (Corporate Governance → Portfolio Board → PLMT → PMT → Execution Teams) as configurable org roles within PrismOS. Each user/team has a role that determines what gate decisions they can make (proposer vs. disposer). Requires auth (Clerk) and a permission model. This is the full Markham (Ch. 8) framework as a software feature.

2. **Portfolio Planning Cadence module** — Annual calendar of portfolio review events with templated agendas, swim lanes by department, and automated report generation. Quarterly Portfolio Review (QPR) as a first-class event type. Would require a scheduling/calendar UI component and email/notification hooks.

3. **Investment Decision Flowchart** — Separate investment decisions from gate decisions (Ch. 8 §8.2.3). Projects pass gates (team-level) AND receive investment authorizations (board-level). Model as two parallel tracks with different approvers. Investment Case document template attached to each investment decision. High governance complexity but PDMA calls this "the minimal process any organization should follow."

4. **Innovation Portfolio (ideas) vs. NPD Portfolio (projects) formal separation** — Implement the PDMA three-portfolio model (Ch. 7 §7.2.2): Ideas → Innovation Portfolio → (idea selection) → NPD Portfolio → (launch) → Product Portfolio. Currently PrismOS blends Ideas and Projects. Formal separation requires a new `Concept` entity type, a promotion workflow, and a Product entity for post-launch tracking.

5. **Post-Launch Review module** — Full post-launch phase with review templates, actuals vs. Investment Case comparison, lessons learned capture, and automatic feedback loop to inform future PRISM scoring weights. Includes a "Did the team deliver what they promised?" accountability audit.

6. **Agile-Stage-Gate hybrid sprint management** — Model sprints within stages: sprint planning, daily scrum log, sprint demo, retrospective, and product version tracking (from protocept to MVP to prototype). Requires a new sprint entity, backlog view, and burndown chart. Cooper's Agile-Stage-Gate hybrid is the next-generation process after classical Stage-Gate.

7. **Product Roadmap + Strategic Technology Roadmap integration** — Dual roadmaps: (a) product roadmap showing planned launches per strategic arena over 3–5 years, (b) technology roadmap showing enabling technology investments feeding future products. Connect technology platform projects to product projects. High value for enterprises, significant data model complexity.

---

## Source Notes

All citations refer to:

- Cooper, R.G. (Ch. 1) — "New Products: What Separates the Winners from the Losers and What Drives Success," pp. 3–43.
- Mugge & Markham (Ch. 2) — "An Innovation Management Framework," pp. 45–57.
- van der Bij & Huizingh (Ch. 7) — "Toward Effective Portfolio Management," pp. 139–153.
- Markham, S.K. (Ch. 8) — "The Politics of Process: The Portfolio Management Framework," pp. 155–179.

Key figures referenced but not reproduced: Fig. 1.1 (types of new products), Fig. 1.2 (Stage-Gate with VoC touchpoints), Fig. 1.3 (iterative/spiral development), Fig. 1.4 (Newness/Familiarity Risk Chart), Fig. 7.1 (four NPPM objectives), Fig. 7.2 (three-portfolio model), Fig. 8.1 (five-level governance structure), Fig. 8.2 (decisions/resources/information flow), Fig. 8.3 (Investment Flowchart), Fig. 8.4 (Portfolio Planning Cadence).

---

## Related Reports

- [PRISM Scoring Model](01-prism-scoring-model.md) — PDMA Handbook Ch. 1 (Cooper) provides the success factors that PRISM criteria operationalize
- [Stage-Gate Process](03-stage-gate-process.md) — PDMA documents Stage-Gate variants, front-end loading, and governance structure in detail
- [Cooper Publications 2024-2026](19-cooper-publications-2024-2026.md) — latest Cooper publications extending PDMA Handbook content with AI-PRISM and Eco-Stage-Gate
- [Portfolio Management](04-portfolio-management.md) — PDMA's NPPM success criteria, portfolio-on-a-page, and cross-project synergy scoring
- [Framework Gap Analysis](12-framework-gap-analysis.md) — maps PDMA-recommended frameworks to PrismOS implementation gaps
- [NPD Success Factors](08-npd-success-factors.md) — detailed success driver synthesis that PDMA Handbook Ch. 1 summarizes
- [R&D Metrics & ISO 56000](17-rd-metrics-iso56000.md) — PDMA metrics (kill rate, pipeline balance, resource fit) overlap with ISO 56008 measurement framework
- [Dataviz Best Practices](06-dataviz-best-practices.md) — visualization recommendations for the PDMA-suggested portfolio views (bubble chart, funnel, risk matrix)
