# PrismOS Phase 1 — Remaining Implementation Plan

> **Status**: v2.0 (revised after 3-critic review)
> **Date**: 2026-03-24
> **Context**: Layers 1-4 complete. 7 pre-UI fixes, then 9 UI batches.
> **Current state**: 678 tests, 26 files, build clean. GitHub: https://github.com/LynyrdGrynyrd/prismos

---

## Changes from v1.0 (based on critic feedback)

1. **Haiku for A2 and A3** — surgical fixes with precise specs (execution efficiency critic)
2. **Added A6** — rename `touchProject` → `touchAndPersistProject` (execution efficiency)
3. **Added A7** — demo data re-verification after F2 fix (execution + risk)
4. **Pc-vs-Ps regression guard moved into A3** — same commit as the fix (risk critic)
5. **Split 5.1 into 5.1a (tokens+shell) and 5.1b (landing page)** (UI architect)
6. **KpiCard + ButtonGroup created in 5.1a** — shared primitives before consumers (UI architect)
7. **5.4 gets its own batch** — domain-critical, needs focused review (execution critic)
8. **3 Phase 1 scope leaks sealed**: kanban removed from 5.5, full Ps config UI removed from 5.7, i18n removed from 5.8 (UI architect)
9. **ScenarioManager cut from 5.3** — phantom feature (UI architect)
10. **Commit after EVERY batch** — enables `git revert` per batch (risk critic)
11. **UI prompts include "write RTL + vitest-axe tests"** instruction (risk critic)
12. **Cooper walkthrough checklist** with specific expected values (risk critic)
13. **Test quality fixes run after A4, parallel with A5 only** — not alongside A4 (execution)
14. **Fix `jest-axe` → `vitest-axe` in CLAUDE.md** testing section (UI architect)

---

## Part A: Pre-UI Bug Fixes (7 fixes)

### Batch A-1: [A1 + A3] in parallel

| Fix | Description | Model | Files |
|-|-|-|-|
| **A1** | Extract `saveProjectsToStorage` to `store/prism-storage.ts` (it's currently module-private — must create shared util first), then wire into eval + financial slices | **sonnet** | store/prism-storage.ts (new), store/prism-evaluation-slice.ts, store/prism-financial-slice.ts, store/prism-project-slice.ts |
| **A3** | Fix `calculateAllFinancials` line ~506: `ps` → `pt` for `calculateEcvTwoFactor`. Add Pc-vs-Ps regression guard test in same commit. | **sonnet** | lib/financial-calculator.ts, lib/__tests__/financial-calculator.test.ts |

→ Commit after batch.

### Batch A-2: A2 (sequential, depends on A1)

| Fix | Description | Model | Files |
|-|-|-|-|
| **A2** | Move 3 `load*` calls before `isHydrated: true` in StoreProvider.tsx | **haiku** | components/providers/StoreProvider.tsx |

→ Commit after batch.

### Batch A-3: [A4 + A5] in parallel

| Fix | Description | Model | Files |
|-|-|-|-|
| **A4** | Remove legacy wildcard `export *` from `types/index.ts`, replace with named exports. Audit all imports across codebase. | **sonnet** | types/index.ts, ~10-20 importing files |
| **A5** | Fix `as any` in `create-entity-slice.ts` — type `repoKey` as `keyof ReturnType<typeof getRepo>` | **haiku** | store/create-entity-slice.ts |

→ Commit after batch.

### Batch A-4: [A6 + A7 + test quality fixes] in parallel

| Fix | Description | Model | Files |
|-|-|-|-|
| **A6** | Rename `touchProject` → `touchAndPersistProject` across all slices (prevents UI agents from calling a misleading helper) | **haiku** | store/prism-*.ts |
| **A7** | Re-verify demo data `ecvTwoFactor` values after F2 fix. Regenerate if needed. | **sonnet** | data/demo-portfolio.ts |
| **Test fixes** | Tighten 5 false-positive assertions, add CSV formula injection guard in `csvCell()`, fix `jest-axe` → `vitest-axe` in CLAUDE.md | **sonnet** | lib/__tests__/*.test.ts, lib/import-export.ts, CLAUDE.md |

→ Commit. Full build + test verification. Push to GitHub.

---

## Part B: Layer 5 — UI Implementation (9 batches)

### Batch B-1: 5.1a — Design System + Layout Shell (sequential — blocks everything)

**Model**: sonnet
**Creates**: Tailwind token overrides (navy, amber, spacing, shadows, border-radius per spec §6.1), AppShell, Sidebar, Header, dark mode toggle, **KpiCard** shared component, **ButtonGroup** (1-10 discrete scoring, 44px mobile targets, two-row layout)
**Does NOT create**: Landing page, PWA manifest (deferred to 5.1b and 5.8)
**Tests**: vitest-axe on ButtonGroup (critical shared primitive)
→ Commit + push.

### Batch B-2: 5.1b — Landing Page (sequential)

**Model**: sonnet
**Creates**: Landing page at `/` with hero (Cooper attribution in H1/H2, "No signup, no credit card" subtext), feature cards, "Launch App" + "View on GitHub" CTAs, responsive
**Tests**: Basic render test
→ Commit + push.

### Batch B-3: [5.2 + 5.3] in parallel

**Model**: sonnet × 2
**5.2 creates**: Portfolio dashboard — KpiCards (using shared component from 5.1a), stage funnel bar chart, innovation type pie/donut, bubble chart (Recharts scatter for Phase 1, NOT visx), recent activity feed, demo data banner
**5.3 creates**: PRISM scoring view — PrismScoringForm (using ButtonGroup from 5.1a, NOT sliders), PrismRadarChart (supplemental), PsDisplay, individual mode only (NO GroupScoringPanel, NO ScenarioManager — Phase 2)
**Conflict prevention**: Both consume shared components from 5.1a. Neither creates shared components. Neither modifies store types.
**Tests**: vitest-axe on status badges, ECV display components
→ Commit + push. Code-simplifier pass.

### Batch B-4: 5.4 — Financial Modeling View (sequential — domain-critical)

**Model**: sonnet
**Creates**: FinancialsForm (dev/comm/validation/feasibility costs, Pd/Pv/Pc inputs, discount rate), CashFlowTable (add/delete rows), EcvDashboard (gate-specific ECV card, two-factor, PI, RR — color-coded), EcvFormulaReference (expandable panel showing active formula)
**Does NOT create**: RmFactorSlider (Phase 2)
**Tests**: vitest-axe on ECV badges. Verify Pc field is distinct from Ps display.
**Review focus**: This is where Pc/Ps confusion surfaces in UI. Verify labels, field bindings, and data flow.
→ Commit + push.

### Batch B-5: [5.5 + 5.6] in parallel

**Model**: sonnet × 2
**5.5 creates**: Pipeline grid view (sortable/filterable table — NO kanban, that's Phase 2), PI ranking table, strategic bucket allocation display (target vs actual)
**Does NOT create**: Kanban view, gate health dashboard, pipeline gridlock detector (all Phase 2)
**5.6 creates**: Methodology hub at `/app/methodology` — 8 Cooper framework pages + 4 complementary framework pages (Design Thinking, JTBD, Lean Startup, Innovation Ambition Matrix), each with theory + formula + citation + "Try it →" link. AI prompt tab with copy-to-clipboard.
**Tests**: Basic render tests
→ Commit + push.

### Batch B-6: 5.7 — Tour + Settings (sequential — needs all views)

**Model**: sonnet
**Creates**: Guided tour (driver.js, opt-in via "Take a Tour" button, NOT auto-launch), Settings page with: dark mode toggle, strategic bucket targets, default discount rate, data management (export JSON/import JSON/export CSV/load demo/clear all)
**Does NOT create**: Full Ps model configuration UI (Phase 2), i18n scaffolding (Phase 3)
**Tests**: Tour completion flag in localStorage
→ Commit + push.

### Batch B-7: 5.8 — Polish + Deploy (sequential — last)

**Model**: sonnet
**Creates**: PWA manifest + service worker, Vercel Analytics component, SEO meta tags (Open Graph for LinkedIn sharing), README.md (domain pain lead, animated GIF placeholder, Deploy to Vercel button, Cooper attribution, MIT badge)
**Does NOT create**: i18n (Phase 3), CONTRIBUTING.md (Phase 3)
→ Commit + push. Code-simplifier final pass.

---

## Part C: Post-UI Verification

| Task | Model | How |
|-|-|-|
| Build + all tests pass | Inline bash | After every batch |
| Code-simplifier | Sonnet agent | After B-3 and B-7 |
| Lighthouse audit | Inline bash | After B-7 |
| Cooper Walkthrough Checklist | **Human (John)** | See checklist below |
| Demo data spot-check | **Human (John)** | See checklist below |
| Deploy to Vercel | Inline `vercel deploy` | After B-7 |

### Cooper Walkthrough Checklist (human verification)

**30-second experience** (landing page → app):
- [ ] Landing page loads, Cooper's name visible in hero area
- [ ] "No signup, no credit card" visible
- [ ] Click "Launch App" → dashboard loads with demo data
- [ ] Bubble chart shows 5+ named projects

**2-minute experience** (dashboard → project detail):
- [ ] Click "Robo-Crop Harvester" in pipeline or bubble chart
- [ ] PRISM weights visible: PA=2.8, MA=1.8, LMS=1.4, LTS=1.4, CNL=1.4, TF=0.8, EF=0.4
- [ ] Radar chart shows 7 axes
- [ ] Ps displayed as ~68% with disclaimer text visible

**10-minute experience** (scoring + financials + methodology):
- [ ] Score a sub-factor using discrete buttons (NOT sliders)
- [ ] Total PRISM score updates in real-time
- [ ] Navigate to financials tab → Robo-Picker ECV shows $1,112.5K
- [ ] Navigate to methodology hub → PRISM page shows all 7 criteria with weights
- [ ] Generate AI prompt → copy to clipboard works

**Values to verify in UI**:
- Robo-Picker ECV = $1,112.5K (Gate 3)
- Robo-Crop Ps = ~68% (mean of 4 evaluators)
- Robo-Crop PRISM total = ~74/100
- SynFlow Valve = killed project, negative ECV
- CleanBurn Catalyst = completed, post-launch, high ECV

---

## Model Routing Summary (v2.0)

| Role | Model | Count |
|-|-|-|
| Orchestration | **Opus** | 1 (this conversation) |
| Complex fixes (A1, A4) | **Sonnet** | 2 |
| Surgical fixes (A2, A5, A6) | **Haiku** | 3 |
| Other fixes (A3, A7, test fixes) | **Sonnet** | 3 |
| UI implementation (B-1 through B-7) | **Sonnet** | 9 |
| Code-simplifier | **Sonnet** | 2 |
| **Total agent dispatches** | | **~20** |

---

## Estimated Timeline

| Phase | Duration | Notes |
|-|-|-|
| Part A (7 fixes, 4 batches) | 30-40 min | Includes verification |
| Part B (9 UI batches) | 2-3 hours | Batch 3 and 5 are parallel |
| Part C (verification) | 20-30 min | Human walkthrough is the bottleneck |
| **Total** | **~3-4 hours** | |
