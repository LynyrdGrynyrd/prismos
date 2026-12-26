# Changelog

All notable changes to Pippin are documented here. Until 0.9.0 it was called PrismOS, and the entries below that version still say so.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [0.10.0] — 2026-12-26

### Added

- **Group estimate**, beside the chances of success on Financials: each person's estimate goes in unseen, then all of them show at once with the average and what it does to the ECV. Up to three rounds, after Cooper's modified Delphi. The project keeps who took part and each round's numbers, without saying whose is whose.
- **Premortem**, on a project's risks: suppose the project has failed, type why, one reason per line, and rate each. They join the risk register.
- **Assumptions**: what must be true for a project to work, and which gate tests it. The gate review lists the untested ones, and the recorded review keeps what was known.
- **Estimates and Outcomes**, on Portfolio: for each stage, how many projects went in, got through, stopped or are still there, beside what your estimates allow once five have an answer. Estimate Pt shows the same for Development and Testing.
- In team mode, an AI agent can add ideas and risks with a token made with "Read and change". A director's agent can also change a project's name, dates, costs, money spent, cash flows and chances; Claude Code asks a person each time. ECV, PI and rank follow.
- An agent can score a project with PRISM, as an AI rater. Its scores never count in the team's score or in Ps.
- What agents changed is listed on the project's page and in Settings, API, each with Undo.
- The MCP server also gives the PRISM scoring prompt.

### Changed

- An export from this version does not open in an older one, which would drop the assumptions and the group estimates.
- A project made from an idea starts with chances nobody has entered, like any other, and has no rank until someone does. Before, it started at 70, 70, 80 and 60% and was ranked on them.

### Fixed

- In team mode the server refuses a project saved past a gate without a recorded decision. Before, only the page checked.
- The prompt for an AI said $0 for a cost or a cash flow that nobody had entered, and counted person-days as dollars.
- In team mode an evaluator's scores are no longer refused on a project whose Monte Carlo summary is from an older version.

---

## [0.9.0] — 2026-12-26

### Changed

- **PrismOS is now called Pippin.** Your data stays where it is: the browser keeps it under the same hidden names, at the same address, and every backup file you have still opens. New ones are named `pippin-export-<date>.json`.
- The MCP server's file is `pippin-mcp.mjs`. It finds exports of either name, and answers from the newest.
- For a team server: every setting that began with `PRISMOS_` begins with `PIPPIN_`, and tokens begin with `pippin_`. The Compose service is `app`, its volume `data`, and the database `/data/portfolio.db`. A server that is given `PRISMOS_DB` stops and says so. The Docker image is `ghcr.io/lynyrdgrynyrd/pippin`.

### Fixed

- On Netlify, a shared link's card names the site's own address without a setting.
- On a phone, every dialog fits the visible screen and scrolls to its buttons, also when it is held sideways. Stacked buttons no longer touch, and tapping a field no longer zooms the page.
- In Settings, Team, a member's name stays in view while the table scrolls sideways.
- In Safari, closing a dialog puts the focus back on the button that opened it. In every browser, so do Estimate Pc, Estimate Pt and the AI jury's View dialogs.
- With a large portfolio in Safari, an import says beforehand when there is no room to keep a copy, instead of failing each time.

---

## [0.8.0] — 2026-12-26

### Before you update a team server

- The server does not start with a `BETTER_AUTH_SECRET` under 32 characters or with a space in it. In `.env`, a comment after an empty value counts as the value, so a copied `.env.example` could run with a secret anyone can read.
- `docker-compose.yml` now names its project `team-portfolio`, and the database's volume after it. A server you already run would start on an empty volume: put `COMPOSE_PROJECT_NAME=<the name of its folder>` in `.env` to keep the old one.
- `DOMAIN` belongs in `.env`.

### Numbers that changed

- A project that was licensed out or spun out no longer counts as a kill in the kill rates. Every project killed before this version still does, until someone gives its reason in the project's edit form.

### Added

- A Kill asks why: technical, market, priorities, licensed out or spun out. The project, its gate review, the CSV export, the API and the MCP server say it.
- In team mode, a way back in: a director makes a password link in Settings, Team, or turns off the two-factor of someone who lost their phone.
- Change Password, and Sign Out Everywhere Else, under Security.
- A team server copies its database every day, before all data is replaced and before an update, and keeps the daily ones for two weeks.
- `team-admin.mjs` in the team image backs up, checks and restores the database, and lets an only director back in.
- `/api/ready` asks the database, looks at the disk, and says when the copies fail.
- The setup guide is written as jobs: install, back up, restore, update and go back, move, and someone cannot sign in (`docs/self-hosting.md`).

### Changed

- An export from this version does not open in an older one, which would drop the reason of a Kill.
- An update refuses a database that a newer version has used, and says which copy to restore.

### Fixed

- Behind HTTPS, as `docker-compose.yml` sets it up, signed-in people were sent back to the sign-in page.
- Closing a tab asks first while text in a brief or a charter is not saved, or waits for you to choose between yours and a colleague's.
- In team mode, an import, Start Fresh or Clear All is refused when a colleague stored something in the meantime, and its Undo survives a reload of the page.
- A page of someone who was signed out or removed leaves the portfolio.
- In team mode a power cut no longer undoes the last saves.
- The roadmap leaves out killed projects that never launched.

---

## [0.7.0] — 2026-12-25

### Added

- In team mode, a read-only API and an MCP address, so scripts, BI tools and AI agents such as Claude read the team's portfolio with the numbers the screens show (`docs/mcp.md`).
- Settings, API: each member makes and revokes their own tokens. A token only reads, expires, and ends when its maker leaves the team.

---

## [0.6.0] — 2026-12-25

### Added

- An MCP server, so Claude and other AI agents can answer questions about a portfolio from an exported file: projects, values, ranks, risks and gate decisions, with the numbers the screens show. It runs on your own computer and changes nothing (`docs/mcp.md`).
- Ready-made Docker images for Intel, AMD and ARM machines, one for each mode.
- In Safari and on an iPhone, the dashboard warns that the browser deletes a site's data after 7 days of use without a visit, and offers Export JSON.
- `PRISMOS_HSTS=off`, for a home server whose other pages are on http.

### Fixed

- Text typed in a project's brief or charter is saved 0.15 seconds after the last key, not 0.6. Closing the tab in between could lose the last words in Firefox.

---

## [0.5.0] — 2026-12-25

### Numbers that changed

Stored projects are re-derived on load, so these figures can differ from what an earlier version showed.

- ECV and the Productivity Index count only money still to be spent. What a stage has already spent leaves both the day it is entered.
- The ECV formula follows the stage as well as the gate, so a Lite or XPress project in Testing or Launch no longer uses its Gate 3 formula.
- A project without a cash flow has no ECV. It used to show a loss.
- Budget variance compares finished stages only, plus a running stage that is already over its plan.
- The scenario tools never fund a project with an ECV of $0 or less, and never rank dollars against person-days.
- The team's PRISM score is the mean of the complete scorecards, and the spread between raters is worked out as Cooper does.
- A launched product has no ECV or Productivity Index: nothing is left to decide with them.
- NPVI counts every launched product, uses the sales its latest review recorded, and never passes 100%.
- The risk-return ratio counts development, validation and launch costs.
- A project takes no rank while a cost it still has ahead is blank, and its page names the cost. A blank cost used to count as $0 in silence, which could lift a project to the top. Enter 0 for a stage that costs nothing; one stored as 0 before this version reads as blank.
- The default gate criteria ask for the work of the stage each gate closes: the business case at Gate 3, a prototype at Gate 4, field tests at Gate 5. A portfolio keeps the criteria it has; Reset to defaults in Settings, Gate Criteria takes the new ones.
- Four sample projects moved to the gate their stage implies, which lowers the sample portfolio's total ECV.

### Added

- Add and update projects from a CSV. Rows match by name, only edited cells change, every change is listed old beside new before it is saved, and Undo puts them back. A stage move across a gate still takes a gate decision.
- In team mode an open page shows what colleagues change within about 30 seconds, without a reload and never under an open edit.
- Report this problem, on the crash screens: a GitHub issue filled in with the error, for the user to read and send.
- The gate meeting on one screen: numbers, open risks, criteria, decision, conditions and next date, with a sheet to hand out and a page to sign. A criterion such as "PRISM score ≥ 65" is answered from the project's own number, and attendees can sign off after the meeting. The recorded page shows who signed off and when, and which criteria nobody answered.
- A gate review begun before the meeting is kept in the browser until it is recorded or discarded.
- PRISM scored as a team, each person on their own card, with the spread between them and a table of who scored what.
- Projects without a value yet are listed with the reason, and take no rank. The pipeline total says how much of it is unranked.
- Where a project's own stage chances and its PRISM estimate disagree, its page and the Portfolio Map say so. Raters whose totals fall on both sides of 65 are flagged.
- Money fields read amounts such as 1.2M, and refuse text they cannot read.
- A risk register on each project, with a heat map and top risks on Portfolio.
- The chance of a gain or a loss, break-even points and the cost of a year's wait beside the ECV.
- Editable cash flows, planned and actual cost by stage, start dates and planned gate dates.
- The Success Screen calculator (Cooper, 1992) and launched-product success rates.
- Undo for an import, a sample load, Start Fresh, Clear All and a promoted idea.
- CSV import reads amounts, dates and semicolon files as Excel writes them, needs only a name column, asks about a number or date that reads two ways and lists every problem at once. The template's columns have clearer names; files made from the old one still import.
- The app keeps working without a network, in localStorage mode.
- One-sentence definitions behind the terms on screen.

### Fixed

- An edit is saved in the browser at once. Closing the tab within a second of one could lose it in Firefox.
- A copy opened over plain http on your own network, such as `http://nas:3000`, can add projects, risks and scores. Add Project did nothing there.
- Members of a team who use the app every day stay signed in. They were signed out after a week.
- Two tabs, or two people, stay in step, and neither overwrites the other's changes. When they change different parts of one project, both changes are kept. An older tab asks for a reload instead of saving over newer data.
- A form keeps what was typed when its save is refused, and says why.
- When the browser's saved data is cleared while the app is open, the page keeps its copy and offers to save or export it.
- A list that fails to load says so and offers Try again. It never reads as an empty portfolio.
- A gate decision and the project it moves are stored together or not at all. When someone else decides the gate first, an open review says so and records nothing.
- Replacing the data lists the PRISM scorecards, risks and customer trials that go with it. Undo refuses when the data has changed since, and Settings lists what putting it back would remove.
- A date field refuses a year outside 2000 to 2099. "27" was stored as the year 27.
- Project pages print with the project's name, and chosen scores stay readable.
- A project page, the pipeline and the portfolio screens fit phones and 200% text.
- Portfolio charts say how many cases they rest on, and give no verdict on a few.

### Security (team mode, an experimental preview)

- A member who may only submit ideas can send 50 a day, and only the latest gate decision can be undone.
- The server decides which fields each role may change. An idea carries its sender's account name.
- A new password takes at least 12 characters, and sign-up no longer tells which emails have an account.
- Removing or demoting a director revokes the invites they made.
- Requests have size limits, and a failed query never logs its values.

---

## [0.4.0] — 2026-04-26

### Added — Projected NPVI (forward-looking pipeline vitality)

**New "Projected NPVI" KPI on the dashboard.** Cooper publishes NPVI as a backward-looking metric over launched products (PrismOS already shows this as the "NPVI" card). The new card extends the metric forward — projecting an active portfolio's contribution using each project's `targetLaunchDate` (or fallback `projectedGateDates['5']`). Useful as a leading indicator of pipeline vitality before launches happen.

- `lib/portfolio-projected-npvi.ts` (new) — `calculateProjectedPortfolioNpvi(projects, totalAnnualSales, lookbackYears, referenceDate)`. Pure. Filters to active/on-hold/red-flag projects with a planned launch date in the forward window. JSDoc tagged `[PrismOS-original]` (Cooper-positioned as a forward extension; not a Cooper-published formula).
- `lib/financial-calculator.ts` — `calculateNpvi` now accepts an optional `referenceDate: Date = new Date()` parameter. Backward-compatible default; the new projected wrapper passes a future-anchored reference date.
- `components/dashboard/Phase2KpiCards.tsx` — 8th KPI card "Projected NPVI" alongside the historical "NPVI" card. Same IRI 25-32% best-in-class tone bands; explicit "(PrismOS extension)" note in the hint.
- `components/shared/CitationLink.tsx` — new `projectedNpvi` citation entry (Cooper 2023 PDMA + IRI 2020 with explicit "PrismOS extension" note).
- 11 new tests: 9 unit (`portfolio-projected-npvi.test.ts` — happy path, target-launch-date fallback to projectedGateDates[5], status filtering, on-hold/red-flag inclusion, forward-window bounds, zero-revenue projects, max-cashflow proxy, empty portfolio) + 1 financial-calculator referenceDate test + 1 Phase2KpiCards card-count update.

### Tests

- Total: 1436 → **1447** (+11)

---

## [0.3.0] — 2026-04-26

### Added — Portfolio Optimization Tier 1

**Cooper-extending MILP optimizer.** Greedy-by-PI (Cooper's recommended practitioner method) remains the default. The new opt-in MILP optimizer exposes the optimality gap and unlocks multi-constraint cases — bucket bounds, mutex, prerequisites — that greedy cannot express. Framing copy in the UI is explicit: "MILP does not supersede greedy; it extends where greedy is silent."

- `lib/optimizer-milp.ts` (new) — pure `optimizePortfolioMilp(projects, constraints)` returning `MilpResult` with selected project IDs, total ECV, total cost, LP-relaxation gap diagnostic. Cascade-error states (`no-projects` / `infeasible` with `bindingConstraint` / `timeout` with `bestFeasible` / `optimal`).
- `optimizePortfolioMilpScenarioMean()` — runs MILP three times on P10/P50/P90 input vectors derived from each project's `financials.monteCarlo` distribution; bridges to the perceived-uncertainty expectation users acquire from the existing per-project Monte Carlo simulator.
- `lib/optimizer-types.ts` (new) — Zod-versioned `OptimizationConstraint` discriminated union (budget / strategicBucket / gateStageCap / mutex / prerequisite, each with `version: 1` for forward-compatibility), `MilpResult` interface, `ScenarioAlgorithm` enum.
- `components/scenarios/OptimizerCompareCard.tsx` (new) — algorithm picker, side-by-side greedy-vs-MILP comparison, "MILP unlocks +$X" callout, scenario-mean P10/P50/P90 badges, full cascade-error UX. Lazy-loaded into `/scenarios` page below the existing greedy-baseline UI (additive; doesn't disrupt the existing manual-selection workflow).
- `app/api/dal/optimize/route.ts` (new stub) — reserved future server-side route path. Returns 501 with a `reservedSince` note.
- 21 new tests: 17 unit (canonical greedy-by-PI counterexample shows greedy=$9 vs MILP=$12 with LP-gap=$0.6; strategic-bucket honoring; mutex/prereq behavior; cascade error states; Zod schema validation; determinism across 50 runs; A5 wrapper) + 4 component (Cooper-extending framing, empty-state, run-button gating, greedy-only flow).

### Added — Dependency policy

- `docs/architecture/dependency-audit.md` (new) — license + maintenance ledger with 6-month recheck cadence. Documents `glpk.js` (GPL-3.0) rejection alongside the existing `shepherd.js` (AGPL) precedent. CLAUDE.md gains a new `## Dependency policy` section pointing at the ledger.
- `yalps` (MIT, v0.6.4) added as the MILP solver. Verified MIT via `npm view`. Bundle weight: ~6KB minified ESM.

### Added — Research artifact

- `docs/research/21-portfolio-optimization-algorithms.md` § Addendum 2026-04-26 — verified npm package licenses, corrections to earlier ecosystem assumptions (`highs-js` doesn't exist on npm — correct name is `highs`; `javascript-lp-solver` is Unlicense not MIT). Tier 1/2/3 implementation roadmap framing.

### Provenance

Plan v2 (committed in `e5c565b`) was produced by 4 parallel research subagents (LP/exact-knapsack, multi-objective/Pareto, MCTS/RL, JS-ecosystem-license-audit) followed by 3 parallel critique agents (architect / scope-risk / cost-tier). All algorithm citations tagged `[verified]` / `[unverified]` / `[engineering judgment]`. `npm view` verification gates closed in real time, catching 2 wrong package-name guesses by research agents. Cooper-extending framing locked after the architect + scope-risk reviewers convergent must-fix.

### Tests

- Total: 1415 → **1436** (+21 from Tier 1 portfolio optimization)

---

## [0.2.0] — 2026-04-25

### Added — Phase 2 Portfolio Analytics

**Stage-gated canvas validation (B-1 + B-1.5)**
- `getCanvasCompletionStatus(project, gateNumber)` pure validator with same-reference short-circuits for memoization-safe consumers.
- Per-field amber/emerald warnings on `ProjectCanvas`; pre-decision banner on `GateReviewForm`; ambient "Brief incomplete (X/Y)" badge on `ProjectDetailView`.
- Variant matrix: commercial-full (5 gates), commercial-lite (3 gates compressed), commercial-xpress (1 gate minimal), TD (4 tech-first gates). Variant gate tables are documented PrismOS interpretations of Cooper's Stage-Gate compression scheme.

**NPPM dashboard panel (B-2 + B-3)**
- `Phase2KpiCards` extended from 4 → 7 cards: Pipeline Health, Kill Rate, Hit Rate, On-Time Gate Rate, Pipeline Balance (new), NPVI (new), Median TTM (new).
- `lib/portfolio-balance.ts`: `calculatePortfolioBalance` (0-1 alignment score from |target − actual| bucket deviations) and `calculatePortfolioNpvi` wrapper (PrismProject-aware launch detection).
- New surfaces: `BudgetVarianceCard` (color+icon variance badges) and `ProductRoadmapTimeline` (SVG Gantt grouped by innovation type). Newness/Risk Matrix already shipped; coverage tests added.

**Formal gate review workflow (B-4)**
- `GateReviewForm` now persists attendees + per-attendee sign-off (was hardcoded empty).
- `GateReviewHistory` collapsed-card header now shows "X/Y deliverables" + "X/Y signed" badges; expanded view lists attendees with sign-off icons.

**Project Charter + Roadmap Timeline (B-5)**
- `ProjectCharterCard` (PDMA Investment Case template) on `ProjectDetailView` — 7 sections, debounced auto-save, "Download HTML" export with XSS-safe `lib/charter-export.ts`.
- `ProductRoadmapTimeline` (SVG Gantt, color-coded by innovation type) on the Portfolio page.

**PRISM Weight Recalibration (B-6)**
- `lib/weight-recalibration.ts` (PrismOS-original synthesis, NOT Cooper-published) — bucket post-launch reviewed projects by criterion mainScore (high ≥7, low ≤4), compute predictive accuracy, suggest weight delta with conservative 0.5× adjustment factor.
- New "PRISM Recalibration" tab in Settings — read-only suggestion table with direction icons, color-banded confidence (high/med/low/insufficient), sample-size + bucket-split details. Suggestions are informational; never auto-applied.

### Added — Cooper-fidelity moat (Buckwild Plan C)

- `<CitationLink>` component (`components/shared/CitationLink.tsx`) — Radix Tooltip-backed 📖 affordance surfacing JSDoc citations as in-UI source links, with a `CITATIONS` library mapping 13 metric keys to verified Cooper sources.
- All 7 dashboard KPI cards now carry citations (Pipeline Health, Kill Rate with PrismOS-UX-threshold note, Hit Rate, On-Time Gate Rate, Pipeline Balance, NPVI with IRI source, Median TTM).
- `docs/research/knowledge-graph.md` — public artifact: Mermaid graph + JSON adjacency + dangling-ref findings + hub/singleton inventory of the report ↔ wiki ↔ source ↔ code citation network.

### Fixed

- **Legacy PRISM drawer Ps divergence** (`lib/prism-calculations.ts`): legacy scenario calc was applying the CLAUDE.md-forbidden Ps regression (slope=1.29, intercept=-27.61), so the legacy drawer showed different Ps values from the modern surfaces for the same scores. Migrated to the lookup-table model — both surfaces now agree.
- **Four citations to non-existent Cooper papers** in `lib/portfolio-analytics.ts`: "Gates with Teeth" PDMA, "Dynamic ECV" PDMA, "Portfolio Bubble Charts" RTM, "Innovation KPIs" PDMA — replaced with verified primary sources (Cooper & Edgett 2012; Cooper, Edgett & Kleinschmidt 2001; Cooper 2023 PDMA), with explicit "PrismOS UX heuristic" notes for derived numeric thresholds.
- **NPVI generic citation** in `lib/financial-calculator.ts`: replaced "Cooper 2024 Portfolio benchmarks PDMA" with the actual benchmark source (IRI 2020 industrial R&D survey) + Cooper 2023 PDMA for the definition.
- **EF criterion scope drift** (`types/prism-criteria.ts`): Cooper's published EF is regulatory-only; PrismOS extends EF1 to include sustainability fit (ESG) and reframes EF2 as macro-trend alignment. Now flagged with explicit PrismOS-scope-extension JSDoc instead of being unflagged Cooper attribution.
- **Report 02 Gate-2 ECV typo**: replaced the broken `... - F×Pf - F` form with both compact `(S×Ps - C×Pt - V×Pd - D) × Pf - F` decision-tree form and the equivalent expanded form that matches `lib/financial-calculator.ts`.
- **NPVI benchmark drift** in reports 04/07: standardized to 25-32% (matches `data/constants.ts` NPVI_BENCHMARK_LOW/HIGH and dashboard tone bands). Older 22-28% references now carry a "superseded" disclosure.
- **PRISM sub-factor name divergence**: `CLAUDE.md` PRISM Criteria Reference table reconciled to canonical sub-factor labels in `types/prism-criteria.ts`. Header note added: "labels mirror types/ exactly; update both together if changing."
- **Slider-based scoring** (`components/prism/criteria-scoring.tsx`): replaced `<input type="range">` with `ScoreButtonGroup` per CLAUDE.md "no sliders for scoring" rule.
- **Color-only score chip** in `AddAiRaterModal` heat-map: added aria-label + ring (the digit was already an icon, but accessibility improved).

### Changed

- **PRISM write-path simplification**: extracted shared `dalWriteError` helper (was duplicated 4×), added equality short-circuit on `queueProjectsStorageWrite` (drops redundant snapshots during rapid scoring bursts), parallelized DAL writes via `Promise.all`, named the visibility flush handler so it can be removed.
- **Research-corpus counts** in `CLAUDE.md`: updated stale "23 reports / 7 wiki / 45 sources" → "29 reports / 11 wiki / ~82 sources" (treat `index.md` as canonical).
- **Ps lookup attribution**: corrected from "16 published calibration points" to "11 directly-observed score/probability pairs + 2 extrapolated edge anchors" across CLAUDE.md, settings UI, and outreach drafts.
- **Living docs freshness pass**: refreshed `README.md` (lead with Cooper-fidelity claim + auditable citation network), `docs/plans/spec-v3.md` (status banner: Phases 1+3+4 + most of 2 shipped), `docs/architecture/refactor-performance-audit-*.md` (added 9th mitigation). Banners added to legacy PIC-fork docs (`feature-roadmap.md`, `data-model.md`, `navigation.md`) so they're not mistaken for current PrismOS guidance.
- **Cooper outreach draft**: corrected the "16 calibration points" claim to "11 directly-observed + 2 extrapolated"; added forward references to the published knowledge graph and the in-UI source affordance.

### Tests

- Added 964 tests over the v0.1.0 → v0.2.0 cycle (436 → 1400). Coverage closure on previously-untested surfaces: `Phase2KpiCards`, `PortfolioOnAPageView`, `BudgetVarianceCard`, `TtmTimelineBar`, `NewnessRiskMatrix`, `gate-review-slice`, `GateReviewHistory`, `CitationLink`, `PrismRecalibrationTab`, plus full coverage on every new lib (`canvas-validation`, `portfolio-balance`, `weight-recalibration`, `charter-export`).
- `vitest.setup.ts`: added ResizeObserver polyfill for Radix Checkbox tests.

---

## [0.1.0] — 2026-03-29

Initial demo release — Phase 1 + Phase 3 + Phase 4 features (PRISM scoring, gate-specific ECV, Productivity Index, Strategic Buckets, NPVI, Ideas pipeline, AI-PRISM workflow, methodology hub, Monte Carlo + scenario optimizer + post-launch value realization, Better Auth + Drizzle/libsql opt-in DB mode). See `docs/ROADMAP.md` for phase history.
