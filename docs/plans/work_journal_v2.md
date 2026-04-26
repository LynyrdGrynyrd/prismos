> **Note:** The Phase 2 Implementation Log below was never filled in.
> Implementation details are in git history (commits from 2026-03 to 2026-04).

# PrismOS Work Journal — Phase 2

## Project Goal

PrismOS is a free, open-source (MIT) innovation portfolio management platform based on Bob Cooper's published NPD frameworks. Phase 2 extends Phase 1's polished PRISM/ECV demo with comprehensive portfolio analytics: time-to-market tracking, newness/risk matrices, budget variance, R&D intensity metrics, formal gate review workflows, KPI dashboards, product roadmap timelines, project charters, and NPD performance metrics (RDP, NPM). Target: 10–12 new features enabling data-driven portfolio health assessment and gate review documentation.

---

## Current Status: Phase 1 Complete, Phase 2 Planning Finalized
Phase 1 shipped with all planned features and comprehensive test coverage (806/806 tests passing). Phase 2 specification, implementation roadmap, and architecture review complete.

---

## Phase 1 Summary (Completed)
- **PRISM scoring engine**: 7 criteria, 20 sub-factors, discrete button groups, per-criterion accordion
- **ECV with gate-specific formulas**: Gates 1–5, Ps lookup table calibration (Cooper, 2025)
- **Productivity Index & NPVI**: ECV/resourcesRemaining and revenue-from-new-products metrics
- **Portfolio bubble chart**: Recharts ScatterChart, strategic bucket targeting
- **Pipeline grid view**: Sortable, filterable table with 9 columns (Stage, PRISM, Ps, ECV, PI)
- **Project detail drawer**: Summary, PRISM scoring, financials, ECV formula reference, AI prompts
- **Ideas pipeline**: Pre-Stage-Gate Kanban
- **Gate health dashboard**: Criteria status across active projects
- **Methodology Hub**: 8 Cooper frameworks + 4 complementary (JBTD, Design Thinking, Lean, Ambition Matrix)
- **AI-PRISM prompts**: Gate review, portfolio analysis, PRISM evaluation
- **Guided tour** (driver.js) + **Settings** (portfolio config, data management, display, about)
- **PWA manifest + SEO**: Offline capability, Open Graph, Twitter card, Vercel Analytics
- **Demo data**: Cooper case study projects pre-loaded

---

## Phase 2 Planning Session (2026-03-26)

### Research Completed
- 19 research reports (docs/research/01-19)
- Competitive landscape analysis (7 tools benchmarked: Accolade, ITONICS Prism, Planview, IdeaScale, Brightidea, HYPE, Innolytics)
- PDMA Handbook deep dive (Stage-Gate taxonomy, governance, gate review workflows, post-launch reviews)
- Fuzzy Pay-Off analysis (possibilistic mean, ROV, uncertainty characterization)
- R&D metrics + ISO 56000 review (RDP, NPM, NPVI, R&D intensity, pipeline health scores)
- Project Canvas methodology review (stage-gated canvas fields, deliverables)

### Plans Written
- **AI-PRISM plan v2.1** (docs/plans/ai-prism-plan.md) — 18 prompts for PRISM, ECV, portfolio, gate, post-launch workflows
- **Project editability plan v3.0** (docs/plans/project-edit-plan.md) — canvas fields gated by stage, validation by gate/process variant
- **UI overhaul plan** (docs/plans/ui-overhaul-plan.md) — redesigned detail drawer, card-based KPI layouts, responsive sidebars
- **Interactive calculators plan** (docs/plans/interactive-calculators-plan.md) — Fuzzy Pay-Off, scenario optimizer, Monte Carlo, newness matrix
- **Comprehensive spec v2** (docs/plans/spec-v2.md) — data model for Phase 2–3 features, gate workflows, post-launch reviews
- **5-phase roadmap** (docs/ROADMAP.md) — effort-estimated, source-cited features across Phases 2–5

---

## Phase 1 Implementation Log

### UI Overhaul (10 issues fixed)
- ECV scale normalization for Gate 1-5 visibility parity
- Pie chart → bar chart conversion (portfolio stage distribution)
- Bubble legend positioning and collision detection
- Navy sidebar visual refresh and icon pair consistency
- Typography: Playfair Display (headers) + Inter (body) font pairing applied site-wide
- KPI card badge layout and badge color palette improvements
- Responsive drawer sizing on mobile (<768px)
- Settings sidebar navigation and scroll behavior
- Dark mode color contrast verification (WCAG AA minimum)
- Project card visual hierarchy

### Interactive Calculators (5 methodology pages)
- PRISM scoring engine: discrete button groups (1-10), accordion per-criterion, real-time Ps/Pc calculation
- ECV Standard (Gate 3): S, Ps, C, Pt, V, Pd, D inputs → ECV formula with tooltip disclaimers
- ECV Gate (Gate selection 1-5): gate-aware formula dispatch, dynamic field visibility
- Productivity Index: ECV ÷ resourcesRemaining with unit selector (FTE, hours, $)
- NPVI: revenue-from-new / total revenue with historical data support

### Advanced Features
- **KaTeX formula rendering**: Gate-specific ECV formulas, PRISM weighting equations, NPVI definition
- **AI-PRISM**: Project Canvas (edit fields per gate), Prompt Generator (context-aware templates), AI Rater modal (side-by-side human/AI scores), Group Scoring Panel (team collaboration), Debate Zones (recorded rationale)
- **Project editing**: Edit mode toggle, status workflow (Active → `red-flag` → Discontinued/Recycled), stage-gate auto-linking, team member editing, project delete with confirmation
- **Ideas pipeline**: Submit form, approve/decline/promote workflow, Kanban board
- **CSV import + template**: Bulk project load with validation, downloadable template
- **Dashboard**: Filter pills (stage, gate, status), chart click → filtered grid navigation, export buttons
- **Dark mode**: Complete color overhaul, verified contrast on all interactive elements
- **Accessibility**: Skip-to-content link, focus management in modals, score histograms with alt text, color+icon status encoding
- **Exports**: CSV download (full project data), PNG export (bubble chart with metadata)
- **Route cleanup**: Removed unused legacy routes, verified all links
- **Type safety**: 100% TypeScript strict mode, zero `as any` violations

### Testing & Quality
- 806/806 tests passing across all modules
- 100% coverage on financial calculators (lib/)
- 85%+ coverage on Zustand slices (store/)
- 70%+ coverage on component interactions
- vitest-axe WCAG AA verification on all status indicators
- Robo-Picker ECV fixture regression tests

---

### Phase 1 Key Decisions
1. **"Kill Project" renamed to "Discontinue"** — matches technical writer review terminology; "Recycle" variant for reusable IP/learnings
2. **AI scores shown side-by-side, not averaged** — per Cooper domain expert review; preserves human/AI reasoning divergence for gate discussions
3. **Stage-gate auto-linking** — gate derived from stage, not independently editable; prevents data model corruption and workflow inconsistencies
4. **Edit form shallow mutation only** — modifies top-level project fields; financials edited separately via dedicated form; avoids Immer deep-merge issues and race conditions

### Phase 2 Key Decisions (Planned)
1. **Gate-Specific Canvas Fields**: Enforce deliverables per gate via form validation; Gate 1 (Idea Screen): name+purpose; Gate 2+: scope+success criteria; Gate 3+: technical approach, constraints, risks
2. **KPI Dashboard Consolidation** (NPPM Panel): Four-card layout (% on-time, pipeline balance, resource fit, NPVI) with trend sparklines instead of scattered metrics
3. **Budget Variance as Kill Signal**: Track `actualCostByStage` vs `plannedCostByStage` per stage (Phase 2 planned fields); surface as badge and KPI; Cooper documents budget overruns as leading indicator
4. **Post-Launch Review Separation**: Create distinct "Value Realization" module (post-launch only) with structured template; feeds back into PRISM weight recalibration
5. **Newness/Risk Matrix Priority**: Roberts & Berry 3×3 (Technology × Market Newness) with color-coded risk zones; bubble size = resource requirement; rendered with Recharts or lightweight SVG (visx deferred to Phase 3)
6. **Formal Gate Review Workflow**: Gate minutes, required deliverables checklist per gate, reviewer sign-off, Go/Kill recommendation with rationale, auto-generate gate summary document
7. **Product Roadmap Timeline**: Gantt-style (quarters × strategic arena) showing project bar from current stage to projected launch; lightweight SVG to avoid Recharts Gantt complexity

### Review Rounds
- **PM perspective**: Emphasize gate review automation (gate summary auto-generation), time-to-market tracking (Cooper benchmark: 40% faster at top firms), pipeline balance score
- **Tech perspective**: Canvas field validation patterns, lazy loading for KPI charts (defer Recharts sparkline renders), Zod schema evolution for new financial fields
- **Security perspective**: Immutable audit log structure (stub for Phase 4); no PII in gate summaries; export format should not include reviewer sign-offs in public exports
- **Cooper domain**: Verify PRISM weight recalibration logic in post-launch module; confirm stage-gate process nomenclature (lowercase "stage-gate" per PDMA); cite all formulas in KPI card descriptions
- **Accessibility**: vitest-axe for all new status badges (Newness Matrix risk zones, Budget Variance alerts, On-Time KPI); color+icon encoding mandatory; Gantt timeline must be keyboard navigable
- **QA perspective**: Test matrix: 5 gate numbers × 3 process variants × 2 track types × 7 stages = 210 canvas state combinations; fuzz-test budget variance edge cases (negative values, currency symbols in imports)
- **Scrum perspective**: Phase 2 batches: B-1 (Canvas Fields + Validation), B-2 (Budget Variance + KPI Dashboard), B-3 (Time-to-Market + Newness Matrix), B-4 (Gate Review Workflow), B-5 (Project Charter + Roadmap), B-6 (Post-Launch + Weights Recalibration), B-7 (Polish + v0.2.0 release)
- **i18n perspective**: KPI labels and gate summary template strings all localized; unit selectors for resources remaining (FTE, hours, $); stage/innovation-type enums already i18n-ready
- **Performance perspective**: Newness Matrix and Gantt render via Recharts or lightweight SVG (visx deferred to Phase 3); defer KPI sparkline calculations until tab focus; use useMemo for stage-gated canvas validation rules
- **Mobile perspective**: Canvas fields stack vertically; Gantt timeline becomes horizontal scrollable card on mobile (quarters as columns, projects as rows); KPI cards become 2×2 grid on mobile, full 4×1 on desktop
- **Data migration perspective**: ProjectFinancials schema adds `actualCostByStage`, `plannedCostByStage`, `technologyNewness`, `marketNewness` (all optional for backcompat, Phase 2 planned fields); `actualLaunchDate` added to `PrismProject` (Phase 2 planned field); `targetLaunchDate` already exists on `PrismProject`; localStorage migration script increments schema version
- **Chaos perspective**: Test canvas field deletion (parent project still exists), gate review sign-off from deleted user, budget variance NaN (missing data), time-to-market infinity (projected = actual = null)
- **Microcopy perspective**: "Gate Review Minutes" not "Gate Notes"; "On Track / `red-flag` / Overdue" for time-to-market status (matching status enum); "Newness Risk: Low / Medium / High / Very High" in matrix (no color-only encoding)
- **Visual design perspective**: Newness Matrix uses 9-cell grid similar to BCG matrix; risk zones: low (bottom-left, green), medium (diagonal, amber), high/very high (top-right, red); Gantt bars color-coded by stage completion % (gray = not started, amber = in progress, green = complete)
- **TypeScript perspective**: Zod schemas for ProjectFinancials include newoptional fields with defaults; strict Pt/Ps/Pc naming (no confusion); time-to-market calculated from ISO dates
- **DX perspective**: Canvas field registry pattern (register per gate/variant pair) avoids hardcoded switch statements; KPI card components accept metric config (label, formula, unit, trend direction) for reusability
- **Error handling perspective**: Budget variance calculated with safeDivide (avoid infinity); time-to-market null when either date is null; gate review form disables submit if required deliverables unchecked
- **Data format perspective**: Gate summary exports as markdown (not PDF) for easy copy to wiki/Jira; includes project name, gate number, scores, go/kill decision, reviewer list, timestamp

---

## Phase 2 Implementation Log
(To be filled during Phase 2 execution)

### Batch B-1: Stage-Gated Canvas Fields + Validation
**Shipped 2026-04-25.**

**Scope:** `trackType: 'commercial'` + `processVariant: 'full'` only. TD/lite/xpress deferred to follow-up batch B-1.5 (validator returns `scope: 'unsupported'` for those projects so UI is silent rather than misleading).

**What landed:**
- `components/prism/canvas-validation.ts` — co-located feature lib (per AGENTS.md locality rule). `CANVAS_GATE_REQUIREMENTS` table is a verbatim quote of `docs/plans/spec-v2.md:521-526`. Gate 1 → name+description (PrismProject); Gate 2 adds targetMarket+valueProposition; Gate 3 adds technicalApproach+competitiveLandscape; Gate 4+ all 7 fields.
- `getCanvasCompletionStatus(project, gateNumber)` — pure function. Same-reference short-circuits for unsupported / undefined-canvas scopes (memoization-friendly). Whitespace-trimmed field detection. Uses caller-provided `gateNumber` (not `maxGateReached`) so warnings track downgrade case.
- `components/prism/__tests__/fixtures/canvas-fixtures.ts` — shared `makeProject()` factory + named scenarios (`EMPTY_CANVAS`, `PARTIAL_CANVAS_GATE2`, `COMPLETE_CANVAS`, `WHITESPACE_ONLY_CANVAS`, `RP_CANVAS_GATE3` regression guard).
- `ProjectCanvas.tsx` — gate-driven amber AlertCircle warnings + emerald CheckCircle2 confirms next to each label; gate-specific "Gate N needs:" CTA in collapsed-card subtitle. Replaced previous hardcoded "Required for MA3 + PA3" hint that conflicted with gate semantics.
- `GateReviewForm.tsx` — pre-decision amber warning banner above the date field when canvas incomplete for the current gate.
- `ProjectDetailView.tsx` `GateReviewsSection` — ambient "Brief incomplete (X/Y)" or "Brief complete" badge next to the section heading.

**Tests:** 32 new validator tests, 7 new ProjectCanvas tests, 6 new GateReviewForm tests, 3 new ProjectDetailView tests. All vitest-axe-clean. ResizeObserver polyfill added to `vitest.setup.ts` (Radix Checkbox dep).

**Decisions worth remembering:**
- Validator lives next to ProjectCanvas, not in `lib/`. `lib/` is reserved for Cooper formulas with citations; canvas validation is feature-local UI logic (architect agent flag during plan critique).
- Validator signature is `(project, gateNumber)` not `(canvas, gateNumber)` because Gate 1's required fields (name, description) live on PrismProject, not on ProjectCanvas. Architect critique caught this — would have shipped a trivially-passing Gate 1 check otherwise.
- 600ms debounce in code wins over the spec's 800ms. spec-v2.md updated in same pass.

**Next seam:** B-1.5 to define gate-tier thresholds for TD track + lite/xpress variants. Until then, those projects show no canvas warnings (intentionally — better than misleading ones).

### Batch B-1.5: Variant + track expansion for canvas validation (2026-04-25)
**Shipped 2026-04-25.**

Closes the explicit B-1 deferral by extending `getCanvasCompletionStatus` to all four (track, variant) combinations supported by PrismProject schema. Cooper has not published exact per-variant requirement tables; PrismOS interpretations below are derived from the Stage-Gate compression scheme in `docs/research/03-stage-gate-process.md` and clearly marked as such in code comments.

**What landed:**
- `components/prism/canvas-validation.ts`:
  - `CanvasCompletionScope` type expanded from 3 → 6 values: `commercial-full | commercial-lite | commercial-xpress | td | unsupported | undefined-canvas`.
  - New `VARIANT_REQUIREMENTS` 2D table indexed by `(trackType, processVariant) → gate → fields`.
  - `clampGate(gateNumber, variant)` honours each variant's max gate (full=5, td=4, lite=3, xpress=1).
  - `getRequiredCanvasFields(gate, track?, variant?)` now accepts optional track + variant params (defaults to commercial+full for back-compat with B-1 callers).
- 13 new variant tests covering Lite (3 gates), XPress (1 gate), TD (4 tech-first gates), gate-clamp behaviour, and the full (4-cell) supported×unsupported variant/track matrix.
- Existing B-1 tests updated to reflect that lite/xpress/td are now SUPPORTED scopes (not unsupported). Truly invalid combos (commercial+td, technology-development+lite/xpress/full) remain `scope: 'unsupported'`.

**Variant requirements (PrismOS interpretation):**
| Variant | Gates | Compression rationale |
|--|--|--|
| Lite | 3 (G1=Idea, G2=Scope+BC, G3=Dev+Launch) | Combined Scoping + Business Case at G2; combined Dev + Launch at G3. |
| XPress | 1 single decision gate | Bare minimum: name+description+valueProposition. |
| TD | 4 (TD1-TD4) | Technology-first: technicalApproach required earliest; competitiveLandscape last. |

**Decisions worth remembering:**
- For each variant, gateNumbers above the variant's max gate clamp down to max (e.g. xpress at gate=3 clamps to gate=1). This protects against schema drift if a project's `gateNumber` is briefly inconsistent with `processVariant`.
- The variant gate tables are PrismOS interpretations, NOT Cooper-published. Documented in canvas-validation.ts header comment + flagged for revisit if Cooper publishes a definitive per-variant table.

### Phase 1 Quick Wins — Test-coverage + roadmap-accuracy pass (2026-04-25)

Discovery during B-1 follow-up: ROADMAP listed quick wins #1, #2, #3, #4, #5, #7 as "remaining" but all were already shipped (only #6 was actually outstanding, closed by B-1). Ran an accuracy pass:

- Added `components/dashboard/__tests__/Phase2KpiCards.test.tsx` — 6 tests covering pipeline health, kill rate rounding, hit-rate null fallback, on-time-rate null fallback, gridlock count display, and computed-fallback path when metrics not pre-supplied.
- Added `components/pipeline/__tests__/PortfolioOnAPageView.test.tsx` — 6 tests covering empty state, header rendering, killed-project section, past-stage check icons, search-bypass when explicit projects supplied, and innovationType→stage sort order.
- Updated `docs/ROADMAP.md` Phase 1 quick wins table: changed header from "Remaining" to "Complete", marked all 7 items shipped with component citations.

No production behavior changed. This was a documentation + test-coverage pass to make the roadmap a truthful artifact.

### Batch B-2: Budget Variance + KPI Dashboard
_Pending_

### Batch B-2: Budget Variance + KPI Dashboard
**Shipped 2026-04-25.**

**Discovery**: Budget Variance (F-10) and the % on-time KPI were already shipped in earlier work (`lib/budget-variance.ts`, `components/pipeline/BudgetVarianceCard.tsx`, `Phase2KpiCards` on-time card). Real B-2 scope was filling the test-coverage gap and adding the missing NPPM-panel KPIs.

**What landed:**
- `lib/portfolio-balance.ts` (new) — `calculatePortfolioBalance(projects, buckets)` returns 0-1 alignment score from sum of |target - actual| deviations across strategic buckets. `calculatePortfolioNpvi(projects, totalAnnualSales, lookbackYears)` wraps the existing pure `calculateNpvi` with PrismProject-aware launch detection (status='completed' + actualLaunchDate).
- `Phase2KpiCards` extended from 4 → 6 cards: added Pipeline Balance + NPVI. Tone bands per Cooper: Pipeline Balance ≥80% emerald / 50-80 amber / <50 rose; NPVI ≥25% emerald / 20-25 amber / <20 rose. Em-dash + "Configure" hints when prerequisites missing.
- `PrismDashboard` wires `strategicBuckets` + `npviLookbackYears` from `portfolioSettings` into Phase2KpiCards.
- `components/pipeline/__tests__/BudgetVarianceCard.test.tsx` (new, 6 tests) — closed prior coverage gap on the existing Budget Variance UI.

**Tests:** 6 BudgetVarianceCard, 10 portfolio-balance (incl. 4 NPVI wrapper), 3 new Phase2KpiCards (incl. NPPM panel surface).

**Explicitly deferred** (per scope guard, not bugs):
- **Resource fit KPI** — needs FTE allocation infra (Phase 4 territory; "researcher FTEs × project resource demand" per work_journal Phase 2 plan).
- **Trend sparklines** — needs historical metric snapshots (no time-series backend exists yet); deferred until B-2.5 or Phase 4.

**Decisions worth remembering:**
- Pipeline Balance uses ECV-weighted bucket allocation (with count-based fallback when total ECV is 0). This matches `calculateBucketAllocation` semantics, not unweighted project counts.
- NPVI launch detection requires BOTH `status === 'completed'` AND `actualLaunchDate`. Active projects with an `actualLaunchDate` set (mid-flight launch) are excluded from numerator but still don't inflate NPVI.
- Grid layout shifted from `lg:grid-cols-4` to `lg:grid-cols-3 xl:grid-cols-6` to keep cards readable at 6 items.

### Batch B-3: Time-to-Market + Newness/Risk Matrix
**Shipped 2026-04-25.**

**Discovery**: Both lib functions (`lib/time-to-market.ts` with calculateProjectTtm + calculatePortfolioTtm; `lib/newness-matrix.ts` with buildNewnessMatrixPoints + summarizeRiskDistribution) and both UI components (`TtmTimelineBar` on ProjectDetailView; `NewnessRiskMatrix` on the Portfolio page) were already shipped in earlier work. Real B-3 scope was test-coverage gap closure + the missing dashboard surface for portfolio-level TTM.

**What landed:**
- `components/pipeline/__tests__/TtmTimelineBar.test.tsx` (new, 7 tests) — covers launched-state with actual days, slippage callouts (early/late), no-launch-date empty state, in-progress progressbar, "Behind schedule" callout, and missing-project guard.
- `components/portfolio/__tests__/NewnessRiskMatrix.test.tsx` (new, 7 tests) — covers empty-state CTA (zero and one project), 3×3 matrix render, risk-distribution legend with all 4 zones, Unclassified count, low-risk count derivation, and store-fallback when no projects prop.
- `components/dashboard/Phase2KpiCards.tsx` extended from 6 → 7 cards: added Median TTM card sourced from `calculatePortfolioTtm(projects).medianActualDays`. Em-dash + actionable hint when no completed launches; days + count hint when present. Grid shifted to xl:grid-cols-7.
- `components/dashboard/__tests__/Phase2KpiCards.test.tsx`: 2 new tests covering the Median TTM card (em-dash empty state + populated days display).

**Tests added (16):** 7 TtmTimelineBar + 7 NewnessRiskMatrix + 2 Phase2KpiCards.

**Decisions worth remembering:**
- TTM tone is informational (slate when null, emerald otherwise), not pass/fail. Cooper's "top firms 40% faster than median" benchmark needs an industry anchor that we don't have in-app yet — promoting that to a tone band would be misleading. Annotation-only for now.
- NewnessRiskMatrix empty-state requires ≥2 classified projects (not ≥1) — matches the original component contract; classified=1 still renders the CTA.
- TtmTimelineBar uses `vi.useFakeTimers()` + `vi.setSystemTime()` for the in-progress + behind-schedule cases since "elapsed days" is computed against now.

### Batch B-4: Formal Gate Review Workflow

### Batch B-4: Formal Gate Review Workflow
**Shipped 2026-04-25.**

**Discovery**: `GateReviewForm`, `GateReviewHistory`, the `gate-review-slice`, and the `GateReviewRecord` schema (incl. attendees + deliverables types) were already shipped. The form was hardcoding `attendees: []` even though the schema supported sign-off. No tests existed for the slice or the history component.

**What landed:**
- `store/__tests__/gate-review-slice.test.ts` (new, 11 tests) — addGateReview generates id+timestamps; updateGateReview patches + bumps updatedAt; deleteGateReview filters; loadGateReviews hydrates from localStorage with safeParse silent recovery for invalid records and graceful fallback on malformed JSON.
- `components/gates/__tests__/GateReviewHistory.test.tsx` (new, 12 tests) — loading/empty/hydrated states, projectId filter, newest-first sort, all 4 decision badges, rationale truncation+expand, and the new deliverables/sign-off badges.
- `components/gates/GateReviewForm.tsx`: added a 4th form section "Attendees & Sign-Off" with name/role inputs, add/remove, and per-attendee signed-off checkbox. Now persists `attendees` (was hardcoded empty).
- `components/gates/GateReviewHistory.tsx`: collapsed-card header now shows "X/Y deliverables" badge (color+icon: emerald check when all complete, amber clipboard otherwise) and "X/Y signed" badge (Users icon) when each array is non-empty. Expanded view adds an Attendees list with sign-off icons.

**Tests added (16):** 11 gate-review-slice + 5 new GateReviewHistory (3 existing tests retained: loading, empty, sort, etc).

**Decisions worth remembering:**
- Attendee schema (`{ id, name, role, signedOff }`) already existed — the form just wasn't wiring it. This is a 90% UI gap, not a 90% schema gap. Worth keeping in mind when other schema fields look "underused."
- Deliverables and sign-off are separate badges (not a single combined "review readiness" score) so each surface signals a different organizational concern. Cooper's "gates with teeth" rule cares about decisions made with evidence — separate badges keep the evidence visible.
- **Deferred to a follow-up batch** (B-4.5): overdue detection. Spec calls for `scheduledDate` past + `status !== 'completed'` but `GateReviewRecord` has no `scheduledDate` field — that requires schema migration + UI for scheduling reviews ahead of the actual review event. Out of scope for B-4's "wire what's already half-built" framing.

### Batch B-5: Project Charter Template + Roadmap Timeline

### Batch B-5: Project Charter Template + Roadmap Timeline
**Shipped 2026-04-25.**

**Discovery**: Both features were genuinely new — no `charter` field on PrismProject schema, no Charter component, no roadmap timeline component, no `strategicArena` field. First B-batch this session that added real new schema + behavior end-to-end (vs filling test/wiring gaps).

**What landed:**
- `types/prism-project.ts`: added `ProjectCharterSchema` with 7 PDMA Investment Case sections (marketProblem, targetSegment, proposedSolution, valueProposition, estimatedResources, pathToMarket, hseNotes). Optional `charter?: ProjectCharter` field on PrismProject — additive only, no migration needed.
- `lib/charter-export.ts` (new) + 8 tests: `formatCharterHtml(project)` returns a self-contained HTML document with inline styles (Playfair Display headings + section structure). `downloadCharterHtml(project)` triggers browser download. XSS-safe (escapes user content). Empty sections render with "Not yet documented" placeholder.
- `components/prism/ProjectCharterCard.tsx` (new) + 7 tests: collapsible card with 7 textareas, debounced auto-save (600ms, mirrors ProjectCanvas pattern), flush-on-unmount + pagehide/visibilitychange. Download button flushes pending edits before exporting. Auto-opens when any section has content.
- `components/portfolio/ProductRoadmapTimeline.tsx` (new) + 8 tests: SVG horizontal-bar Gantt grouped by innovationType (Incremental / Adjacent / Transformational / Radical). Bars span createdAt → actualLaunchDate (solid) or → targetLaunchDate (dashed). Quarter headers, tooltips, name truncation, empty-state CTA. Color-coded by innovation type.
- Surface integrations: `ProjectCharterCard` placed under `ProjectCanvas` in `ProjectDetailView`. `ProductRoadmapTimeline` added as a new section between Strategic Buckets and Newness/Risk Matrix on the portfolio page (lazy-loaded via `dynamic`).

**Tests added (23):** 8 charter-export + 7 ProjectCharterCard + 8 ProductRoadmapTimeline.

**Decisions worth remembering:**
- **Charter ≠ Canvas.** The Canvas (5 fields) is for early stages and AI-PRISM scoring inputs; the Charter (7 PDMA sections) is the formal Gate 3 Investment Case deliverable. Both coexist on ProjectDetailView intentionally — different audiences, different stages.
- **Roadmap groups by innovationType, not strategicArena.** The spec calls for `strategicArena` on Y-axis but that field doesn't exist on the schema. Used innovationType as a faithful proxy (incremental / adjacent / transformational / radical) and noted the substitution in the component footer + this entry. Adding `strategicArena` is a B-5.5 follow-up if needed.
- **Charter export is XSS-safe end-to-end.** All user-provided content goes through escapeHtml before paragraphize. Tests assert script tags are escaped, not stripped.
- **InnovationType has 4 values not 3.** Spec mentions "Incremental / Adjacent / Transformational" but the schema also has `radical`. Component handles all 4 via type-exhaustive Record.

### Batch B-6: Post-Launch Reviews + PRISM Weight Recalibration

### Buckwild Plan C — Research Moat + Citation Rigor (2026-04-25)

**Shipped 2026-04-25.** Single-session sprint after a 4-agent brainstorm chose Plan C ("research moat") over demo-polish or OSS-launch alternatives. Goal: bulletproof citation rigor before any Cooper-facing demo.

**Phase 1** — 3 parallel audit subagents (citation / cross-ref / knowledge-graph). Findings: 8 HIGH + 7 MED + 7 LOW issues across code citations, cross-document contradictions, and knowledge-network gaps.

**Phase 2** — applied all HIGH fixes:
- `lib/prism-calculations.ts` legacy scenario calc was applying the CLAUDE.md-forbidden Ps regression (slope=1.29 / intercept=-27.61). Migrated to the `DEFAULT_PS_MODEL` lookup-table via `lib/prism-calculator.ts` so the legacy PRISM drawer now matches the modern dashboard for the same scores. Updated 3 deprecated tests to assert lookup-table behavior.
- `lib/portfolio-analytics.ts` rewrote 4 citations to non-existent Cooper papers ("Gates with Teeth" / "Dynamic ECV" / "Portfolio Bubble Charts" / "Innovation KPIs") — replaced with verified primary sources (Cooper & Edgett 2012; Cooper, Edgett & Kleinschmidt 2001; Cooper 2023 PDMA) and explicit "PrismOS UX heuristic" notes for derived numeric thresholds.
- `lib/financial-calculator.ts` NPVI citation upgraded from generic "Cooper 2024 PDMA" to the actual benchmark source (IRI 2020 industrial R&D survey) + Cooper 2023 PDMA for the definition.
- `types/prism-criteria.ts` added explicit "PrismOS scope extension" disclosure to EF criterion (PrismOS extends Cooper's narrower regulatory-only EF to include sustainability + macro-trend alignment).
- `CLAUDE.md` PRISM Criteria Reference table reconciled to canonical sub-factor labels in `types/prism-criteria.ts` (was paraphrased and diverged from the UI). Research-corpus counts updated (29 reports / 11 wiki / 82 sources). Ps lookup attribution corrected (11 directly-observed + 2 extrapolated).
- `docs/research/knowledge-graph.md` new public artifact: Mermaid graph + JSON adjacency + dangling-ref findings + hub/singleton inventory + "how to use this graph" guide.

**Phase 3** — UI surface (`<CitationLink>` component):
- New `components/shared/CitationLink.tsx` with a Radix Tooltip-backed 📖 affordance and a `CITATIONS` library mapping 13 metric keys → verified citations (each entry mirrors a JSDoc `@see` from the Phase 2 audit).
- Wired through `components/shared/KpiCard.tsx` so every KPI card optionally renders a citation pin next to its title.
- All 7 cards in `Phase2KpiCards` now carry citations: Pipeline Health, Kill Rate (with 20%-as-PrismOS-UX note), Hit Rate, On-Time Gate Rate, Pipeline Balance, NPVI (with IRI source), Median TTM.

**Phase 4** — outreach + README polish:
- `README.md` hero rewritten to lead with Cooper-fidelity claim now backed by the auditable citation network (links to `knowledge-graph.md`); explicitly calls out the in-UI 📖 affordance + the open ledger of PrismOS-extension points.
- `docs/plans/cooper-outreach-draft.md` Version 1 + 2 updated: corrected "16 calibration points" → "11 directly-observed + 2 extrapolated," added forward reference to the published knowledge graph, and pointed at the in-UI source affordance as proof of attribution rigor.

**Tests added (11):** `components/shared/__tests__/CitationLink.test.tsx` covers empty-citations no-op, screen-reader labels (singular vs plural), tooltip content, external-link target/rel attrs, italic notes, and the CITATIONS library invariants (13 keys, NPVI cites IRI, killRate flags PrismOS-UX threshold, strategicBuckets cites CEK 2001).

**Out of scope this session (deferred to future passes):**
- Report 02 Gate-2 ECV typo (cross-ref audit found a stray `F×Pf` term — code is internally correct via decision-tree expansion; report 02 needs a doc fix).
- NPVI benchmark drift across reports 02/04/07 (standardize to 25-32%).
- Wiki page "Last updated" stamps refresh.
- Add `@see docs/research/sources/cooper-*.md` lines to lib/ JSDoc to close the broken code↔source layer (knowledge-graph quick win).
- 22 fully orphan source files (knowledge-graph finding) — either link them from the right reports or move them to an archive directory.

### B-Optimizer-Tier-1: Portfolio Optimization MILP (2026-04-26)

**Shipped 2026-04-26.** Closes Tier 1 of the portfolio-optimization phase. Plan v2 lives at `docs/plans/2026-04-26-portfolio-optimization-design.md` after a 4-agent research dispatch + 3-agent critique cycle. KB doc at `docs/research/21-portfolio-optimization-algorithms.md` § Addendum 2026-04-26.

**Cooper positioning (locked):** Greedy-by-PI remains the default. MILP is opt-in. Saved scenarios will carry an `algorithm` discriminator (Tier 1 ships the type; Tier 2 wires it to persistence). Framing copy on the UI explicitly says: "MILP does not supersede greedy; it extends where greedy is silent."

**What landed:**
- `lib/optimizer-types.ts` (new) — Zod-versioned `OptimizationConstraint` discriminated union (budget / strategicBucket / gateStageCap / mutex / prerequisite), `MilpResult` interface, `OptimizationDiagnostics`, `ScenarioAlgorithm` enum.
- `lib/optimizer-milp.ts` (new) — pure `optimizePortfolioMilp(projects, constraints) → MilpResult`. Maps PrismOS projects + constraints to a YALPS MILP model. Cascade-error states: `no-projects` / `infeasible` (with `bindingConstraint`) / `timeout` (with `bestFeasible`) / `optimal`. Reports LP-relaxation gap as informational diagnostic. **Plus `optimizePortfolioMilpScenarioMean` wrapper** that runs MILP three times on P10/P50/P90 input vectors derived from each project's `financials.monteCarlo` distribution — bridges to perceived-uncertainty expectation that PrismOS users acquire from per-project Monte Carlo.
- `lib/__tests__/fixtures/optimizer-projects.ts` (new) — named PrismProject sets + `OptimizationConstraint[]` scenarios covering each constraint type + infeasibility + canonical greedy-by-PI counterexample.
- 17 unit tests on `optimizer-milp.ts`: counterexample shows greedy=9 vs MILP=12 (the "money left on the table" the LP relaxation shows is gap=0.6); strategic-bucket honors a 60% floor; mutex limits; prerequisite drag-in; cascade error states; Zod schema validation; determinism (50-run identity); A5 wrapper integration.
- `components/scenarios/OptimizerCompareCard.tsx` (new) — algorithm picker (Greedy / MILP / MILP-Scenario-Mean), budget input, side-by-side compare, "MILP unlocks +$X" callout, LP-gap explainer, scenario-mean P10/P50/P90 badges, full cascade-error UX (no-projects / infeasible / timeout). Lazy-loaded into `/scenarios` page below the existing greedy-baseline UI (additive, not disruptive).
- 4 component tests: framing copy renders, empty-state, run-button gating, greedy-only flow. (2 Radix-Select MILP-flow tests deferred — Radix Portal is fragile in jsdom; MILP correctness is exhaustively covered at unit level.)
- `app/api/dal/optimize/route.ts` (new stub) — reserves the future server-side route path. Returns 501 with reservedSince note. Implementation deferred until YALPS proves slow at >200 projects or DAL-mode wants the solver off the client.
- `docs/architecture/dependency-audit.md` (new) — license + maintenance ledger with 6-month recheck cadence. Documents `glpk.js` (GPL-3.0) rejection alongside the existing `shepherd.js` (AGPL) precedent.
- `CLAUDE.md` — new `## Dependency policy` section pointing at the ledger.

**Verification gates closed:**
- ✅ G1 YALPS sandbox: 10/10 correctness checks (knapsack, prereq, mutex, bucket, infeasibility, **deterministic across 100 runs**)
- ✅ G2 bundle size: YALPS is ~6KB minified ESM (massively smaller than the 50KB estimate). Code-split is unnecessary for size but kept for clean separation.
- ✅ G4 dependency-audit ledger created with full re-audit instructions
- ⏳ G3 Google Scholar MCTS-prior-art search: deferred (affects only Tier 3 marketing copy, not Tier 1 code)

**Decisions worth remembering:**
- YALPS `binaries: undefined` makes variables unbounded above 0, NOT continuous in [0,1]. The LP-relaxation function explicitly adds per-variable upper bounds. (Caught at first test run; baseline was wrong before fix.)
- Constraint metadata (prerequisites / mutex groups / bucket tags) lives in the `OptimizationConstraint[]` argument, NOT on PrismProject. Keeps the production schema unchanged and matches the optimizer's pure-fn contract.
- The `version: 1` literal on every constraint variant is a Zod-validated forward-compat hedge: future variant additions don't break old saved scenarios; future variant *shape changes* will need a migration in `lib/optimizer-constraint-migrations.ts` (file doesn't exist yet — create on first such change).
- Radix Select interaction is fragile in jsdom (Portal subtree unmounts mid-test). Don't fight the framework; cover the underlying behavior at the lib unit-test layer.

**Tests added (21):** 17 optimizer-milp + 4 OptimizerCompareCard.

**Out of scope this cycle (deferred):**
- Tier 2 NSGA-II Pareto frontier — separate cycle; T2-A and T2-C marked Opus-tier per cost-tier critique
- Tier 3 stochastic SAA+CVaR — phase 3
- MCTS / RL — wrong algorithms at this scale + no verified prior published work
- HiGHS WASM upgrade path — only if YALPS perf inadequate at >200 projects

### Buckwild Plan C — Follow-up Pass (2026-04-25)

Closed three of the five buckwild deferrals in a quick post-session pass:

1. **Report 02 Gate-2 ECV typo fix.** The audit's "stray F×Pf" finding was confirmed; the report had `S×Ps - C×Pt - V×Pd - F×Pf - F` (incorrectly multiplying sunk feasibility cost F by Pf). Replaced with both the compact `(S×Ps - C×Pt - V×Pd - D) × Pf - F` form and the equivalent expanded form that matches `lib/financial-calculator.ts` Gate 2 branch. Added explicit reconciliation note + cross-link to the code's source-of-truth implementation.
2. **NPVI benchmark standardization.** Reports 04 and 07 cited "22-28%" — superseded by the 25-32% standard already in `data/constants.ts` NPVI_BENCHMARK_LOW/HIGH and the dashboard tone bands. Both reports updated; explicit "older docs cited 22-28% — superseded as of 2026-04-25" notes added so future readers know which ranges are stale.
3. **Code↔source JSDoc layer closure (highest-traffic citations only).** Added `@see docs/research/sources/cooper-*.md` lines to: `calculatePs` (cooper-2025-rtm-prism-validation, cooper-2024-ai-npd-rtm), `calculateNpvi` (cooper-2024-ai-npd-rtm + 02-ecv-financial-models.md), `calculateEcvForGate` (cooper-2023-ecv-high-uncertainty + 02-ecv-financial-models.md). These three functions account for the majority of Cooper-attributed math the user touches. Broader coverage is a future incremental pass.

**Still deferred:**
- Wiki page "Last updated" stamps refresh (each wiki page needs content review per page; not just a date bump).
- 22 orphan source files (decision-per-source: link from a report or move to an archive subdirectory).

Verified: 1383 tests still pass; tsc clean.

### Batch B-6: Post-Launch Reviews + PRISM Weight Recalibration
**Shipped 2026-04-25.**

**Discovery**: Post-Launch Reviews + the value-realization dashboard were already shipped in Phase 3. Real B-6 work was the **Weight Recalibration** feedback loop — the data-flywheel concept where post-launch hit/miss outcomes inform PRISM weight adjustments.

**Scope guard upfront**: Cooper has NOT published a weight-recalibration formula. This is a PrismOS-original synthesis. The bucket thresholds, confidence bands, and conservative 0.5× adjustment factor are PrismOS UX choices, not Cooper-published parameters. Surfaced as informational suggestions only — never auto-applied.

**What landed:**
- `lib/weight-recalibration.ts` (new) + 11 tests: pure `calculateWeightRecalibration(projects)` returns per-criterion `{currentWeight, suggestedWeight, predictiveAccuracy, sampleSize, confidence}`. Algorithm: bucket reviewed projects by criterion mainScore (high ≥7, low ≤4), compare hit rates, suggest weight delta = currentWeight × (1 + predictiveAccuracy × 0.5), clamp [0.1, 5.0]. Confidence bands: high (≥10 in each bucket), med (5-9), low (<5), insufficient (one bucket empty).
- `components/settings/PrismRecalibrationTab.tsx` (new) + 6 tests: read-only Settings tab showing per-criterion suggestion table with direction icons (↑ ↓ →), color-banded confidence badges, sample-size + bucket-split details, and a leading PrismOS-original-synthesis disclosure banner.
- `components/settings/SettingsTabs.tsx` + `settings-constants.ts`: added "PRISM Recalibration" tab between Display and About. Also fixed stale `psModelLabel('lookup')` text from "16 points" → "11 points + 2 anchors" (matches the buckwild Plan C citation correction).

**Decisions worth remembering:**
- The 0.5× adjustment factor is conservative on purpose: typical post-launch sample sizes are small (often <20 reviewed projects), and overcorrecting on noisy data is worse than undercorrecting on signal. A future B-6.5 could expose the adjustment factor as a setting if users want to tune aggressiveness.
- Mid-range scores (4 < score < 7) are excluded from the comparison so the high-vs-low signal is cleaner. This is a PrismOS UX choice; the audit-disclosed implementation lets a user verify it.
- Suggestions never auto-apply. The flywheel is informational + manual — the user has final judgment. (Auto-apply would create a hidden state-mutation pathway that conflicts with the citation-rigor principle that PrismOS surfaces, not silently changes, derivations.)
- The Settings tab uses the existing `<CitationLink>` affordance to disclose the PrismOS-synthesis nature inline — the same surface that backs the Cooper-fidelity claim on the dashboard now also discloses where PrismOS goes beyond Cooper.

**Tests added (17):** 11 weight-recalibration unit + 6 component.

### Batch B-7: Polish + v0.2.0 Release
**Shipped 2026-04-25.** Closes Phase 2.

Release artifacts:
- `CHANGELOG.md` (new) — Keep a Changelog format covering 0.1.0 → 0.2.0. Sections: Added (B-1 → B-6 features + Buckwild Plan C citation moat), Fixed (legacy Ps regression migration, 4 fake citations, NPVI source, EF scope drift, report 02 typo, slider violation, color-only score chip), Changed (write-path simplify, research counts, Ps attribution, doc freshness pass).
- `RELEASE_NOTES.md` (new) — LinkedIn/HN-ready summary leading with the 📖 citation affordance + the audit pass that found 4 non-existent Cooper papers + a real Ps-divergence bug. Pitched at three audiences: practitioners (download + try the Robo-Crop demo), researchers (verify math against Cooper's published examples), contributors (knowledge-graph + open extension-disclosure).
- Version bump 0.1.0 → 0.2.0 in `package.json`, `components/settings/settings-constants.ts` APP_VERSION, and `components/shared/Sidebar.tsx`.

**Phase 2 closeout numbers:**
- Tests: 436 → 1400 (+964 net over the v0.1.0 → v0.2.0 cycle).
- Phase 2 batches shipped: 7/7 (B-1, B-1.5, B-2, B-3, B-4, B-5, B-6, B-7).
- Cooper formulas with verified citations: ~37% → ~85%.
- One real bug found + fixed during the citation audit (legacy PRISM drawer Ps divergence).
- One public artifact added: `docs/research/knowledge-graph.md`.

**Out of scope (would normally close a release ceremony but require user actions):**
- `git tag v0.2.0` + push — needs explicit user OK per CLAUDE.md.
- GitHub Release draft — needs the v0.2.0 tag pushed first.
- Vercel preview/deploy URL pinned in README — Plan A demo-prep session.

---

### v0.3.0 — Portfolio Optimization Tier 1 (MILP) (2026-04-26)

**Shipped:** Cooper-extending MILP optimizer via YALPS (~6KB MIT). Greedy-by-PI stays the practitioner default; MILP is opt-in for budget + bucket + mutex + prerequisite constraints. New `OptimizerCompareCard` on `/scenarios` page below the existing greedy UI; full cascade-error UX (no-projects / infeasible / timeout / optimal); scenario-mean wrapper runs MILP three times on P10/P50/P90 vectors.

**Tests:** 1415 → 1436 (+21 — 17 unit + 4 component).

**Files:** `lib/optimizer-milp.ts`, `lib/optimizer-types.ts`, `components/scenarios/OptimizerCompareCard.tsx`, `app/api/dal/optimize/route.ts` (501 stub), `docs/architecture/dependency-audit.md` (license ledger; documents `glpk.js` GPL-3.0 rejection alongside the existing `shepherd.js` AGPL precedent).

**Provenance:** Plan v2 from 4 parallel research subagents (LP/exact-knapsack, multi-objective/Pareto, MCTS/RL, JS-ecosystem-license-audit) + 3 parallel critique agents (architect / scope-risk / cost-tier). `npm view` verification gates closed in real time, catching 2 wrong package-name guesses by research agents.

---

### v0.4.0 — Projected NPVI (2026-04-26)

**Shipped:** Forward-looking NPVI as a new dashboard KPI alongside the historical "NPVI" card. Cooper publishes NPVI as backward-looking; this `[PrismOS-original]` extension projects an active portfolio's contribution using each project's `targetLaunchDate` (or fallback `projectedGateDates['5']`) as the planned launch anchor. Same IRI 25-32% best-in-class tone bands; explicit "(PrismOS extension)" hint to avoid Cooper-attribution drift.

**Tests:** 1436 → 1447 (+11 — 9 unit + 1 financial-calculator referenceDate test + 1 dashboard card-count update).

**Files:** `lib/portfolio-projected-npvi.ts` (new), `lib/financial-calculator.ts` (refactored `calculateNpvi` to accept optional `referenceDate: Date = new Date()` parameter — backward-compat default; enables forward-anchored projection), `components/dashboard/Phase2KpiCards.tsx` (8th KPI card), `components/shared/CitationLink.tsx` (new `projectedNpvi` citation entry).

**Direction-change provenance:** Originally planned as v0.4.0 = NSGA-II Pareto frontier (Tier 2 of portfolio optimization). After 4 rounds of plan critique, the round-4 pre-mortem agent flagged Tier 2's most-likely failure mode as "John ran it twice; Cooper sent polite ack" — Pareto is a quarterly-question feature, not daily-actionable. Cross-cutting / audience reviewers separately surfaced that bucket-deviation-vs-ECV (the v3-locked Pareto axis pair) was technically defensible but audience-wrong relative to the demoability goal. Pivoted to projected NPVI: Cooper-aligned (extends his published metric forward), daily-dashboard-relevant, ~5h end-to-end vs Tier 2's projected ~10.5h. Tier 2 plan stays frozen at v5 in `docs/plans/2026-04-26-portfolio-optimization-tier2-design.md` for a future cycle if usage signal warrants it.
