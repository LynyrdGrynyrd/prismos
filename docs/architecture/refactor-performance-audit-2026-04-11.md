# PrismOS Refactoring and Performance Audit

Date: 2026-04-11

## Summary

This audit focuses on **refactoring opportunities** and **performance optimization opportunities** after the earlier security/correctness audit was substantially closed.

The earlier work already removed the largest concrete bundle hotspots:

- `/portfolio` -> `167 kB`
- `/pipeline/[id]/prism` -> `196 kB`
- `/pipeline/[id]/financials` -> `220 kB`
- `/scenarios` -> `202 kB`

That means the biggest remaining opportunities are no longer isolated route-size wins. They are now mostly **architecture and ownership problems**:

1. the authenticated app still hydrates through a **single global store/provider gate**
2. the store still carries **two overlapping product models** (`projects` and `prismProjects`)
3. several major route entry components still combine **UI state, domain state, filtering, persistence triggers, and view orchestration** in large client components

### Update after first implementation pass

- `StoreProvider` now blocks only on **core Prism data + portfolio settings**, not every DAL-backed slice.
- `loadPrismData()` and `loadPortfolioSettings()` are now awaitable and boot in parallel.
- Scenarios, gate reviews, and post-launch reviews now hydrate from the feature surfaces that actually use them.
- `PrismDashboard` and `PipelinePageContent` now own their shared derived route data and pass prop-driven inputs into KPI/chart/view children instead of recomputing through repeated leaf subscriptions.
- `SettingsTabs` has been split into a small tab shell plus feature-owned modules for portfolio settings, data management, display, and about content.
- `IdeasPageContent` has been reduced to a smaller route shell with extracted header/filter/card components, and idea-to-project construction now lives in a shared helper instead of being duplicated between the route and review dialog.
- The dual-model compatibility layer now spans the remaining active legacy component consumers as well: dashboard charts, impact surfaces, pipeline helpers, governance meeting prep, gate decisions, the partner drawer, and the shared filtered-projects hook all read legacy state via [store/legacy-hooks.ts](/home/john/prismos/store/legacy-hooks.ts) instead of raw `state.projects` / `state.portfolioConfig` selectors.
- A new [store/legacy-domain-state.ts](/home/john/prismos/store/legacy-domain-state.ts) module now centralizes shared legacy project/config/idea mutations, so legacy store writes are no longer reimplemented ad hoc in `project-slice`, `portfolio-slice`, `ideas-slice`, and the final `portfolioConfig` commit path in `governance-slice`.
- A new [store/legacy-domain-repo.ts](/home/john/prismos/store/legacy-domain-repo.ts) module now centralizes shared legacy DAL access for projects, portfolio config, and ideas, so direct repo calls are no longer scattered across the main legacy slices.
- A governance ownership pass now removes the duplicated top-level governance/report arrays from the store: governance events and generated reports now flow through `portfolioConfig` as their single legacy source of truth instead of being mirrored in both `governance-slice` and `portfolioConfig`.
- A new [store/prism-project-write.ts](/home/john/prismos/store/prism-project-write.ts) module now centralizes the shared “touch project, save local storage, write DAL” path used by the PRISM hot-write cluster, so evaluation, financial, and post-launch project-flag sync actions no longer each reimplement the same project-persistence tail work.
- That helper now snapshots the updated project before DAL persistence, which closes an Immer draft-leak hazard in shared PRISM write paths.
- [store/prism-project-slice.ts](/home/john/prismos/store/prism-project-slice.ts) now routes `updatePrismProject()` through that same PRISM write boundary, so the base project-update path no longer owns a separate save/update implementation.
- The PRISM scoring path now also batches rapid score edits: [store/prism-evaluation-slice.ts](/home/john/prismos/store/prism-evaluation-slice.ts) exposes `updatePrismRaterScoresBatch()`, [lib/prism-score-updates.ts](/home/john/prismos/lib/prism-score-updates.ts) centralizes the nested score mutation logic, and [components/prism/use-prism-scoring-session.ts](/home/john/prismos/components/prism/use-prism-scoring-session.ts) debounces score bursts into a single persisted evaluation write while keeping the scoring UI optimistic.
- The next PRISM write-path pass now pushes that persistence boundary further: [store/prism-project-write.ts](/home/john/prismos/store/prism-project-write.ts) debounces localStorage and DAL writes behind one shared queue, so rapid PRISM project mutations can update in-memory state immediately without forcing a full storage/DAL write on every intermediate flush.
- [components/financials/FinancialModelingView.tsx](/home/john/prismos/components/financials/FinancialModelingView.tsx) now routes the ECV financial form through a local [components/financials/use-financial-modeling-session.ts](/home/john/prismos/components/financials/use-financial-modeling-session.ts) hook, so repeated financial field and cash-flow edits collapse into one store update on flush instead of committing the whole project on every intermediate interaction.
- [components/prism/AddAiRaterModal.tsx](/home/john/prismos/components/prism/AddAiRaterModal.tsx) now submits a scored AI rater through one [store/prism-evaluation-slice.ts](/home/john/prismos/store/prism-evaluation-slice.ts) action, so the “add AI rater” flow no longer chains separate rater and score writes for what is conceptually one evaluation update.
- [components/prism/ProjectCanvas.tsx](/home/john/prismos/components/prism/ProjectCanvas.tsx) now keeps canvas text edits local in the form and flushes one debounced project update on idle/exit, so the project brief no longer writes through the store on every typing burst.
- The legacy PRISM drawer scoring surface now also buffers rapid score changes locally: [components/prism/criteria-scoring.tsx](/home/john/prismos/components/prism/criteria-scoring.tsx) now reads through [components/prism/use-legacy-prism-scoring-session.ts](/home/john/prismos/components/prism/use-legacy-prism-scoring-session.ts), and [store/prism-slice.ts](/home/john/prismos/store/prism-slice.ts) exposes one batched `updateRaterScoresBatch()` path so score-button bursts no longer recalculate the active scenario on every event. (Note: `criteria-scoring.tsx` replaced its `<input type="range">` slider with `ScoreButtonGroup` in commit ad16225 to comply with CLAUDE.md "no sliders for scoring" rule.)
- The legacy PRISM drawer financial panel now follows the same pattern: [components/prism/financials-panel.tsx](/home/john/prismos/components/prism/financials-panel.tsx) reads through [components/prism/use-legacy-prism-financial-session.ts](/home/john/prismos/components/prism/use-legacy-prism-financial-session.ts), and [store/prism-slice.ts](/home/john/prismos/store/prism-slice.ts) now exposes `replaceScenarioFinancials()` so rapid field/cash-flow edits collapse into one scenario financial update per burst.
- [components/pipeline/ProjectDetailView.tsx](/home/john/prismos/components/pipeline/ProjectDetailView.tsx) now keeps status transitions inside the existing route-local edit draft and only commits them through the page’s save action, so the last active detail editor no longer mixes immediate status writes into an otherwise single-save workflow.
- The authenticated shell no longer sits behind `StoreProvider`: [app/(app)/layout.tsx](/home/john/prismos/app/(app)/layout.tsx) now renders [components/shared/AppShell.tsx](/home/john/prismos/components/shared/AppShell.tsx) outside the store hydration boundary, and [components/providers/StoreProvider.tsx](/home/john/prismos/components/providers/StoreProvider.tsx) now only gates route content with a content-only fallback.
- [components/prism/PrismScoringView.tsx](/home/john/prismos/components/prism/PrismScoringView.tsx) is now thinner as well: the scoring-session state lives in [components/prism/use-prism-scoring-session.ts](/home/john/prismos/components/prism/use-prism-scoring-session.ts), while the header and group-mode onboarding callout now live in nearby feature-owned components instead of staying embedded in one large view file.

## Current state snapshot

### Route and provider shape

- [app/layout.tsx](/home/john/prismos/app/layout.tsx) is now a clean global shell.
- [app/(app)/layout.tsx](/home/john/prismos/app/(app)/layout.tsx) scopes the authenticated shell correctly.
- [components/providers/StoreProvider.tsx](/home/john/prismos/components/providers/StoreProvider.tsx) now gates only authenticated route content behind one core hydration step; the shared shell itself renders outside that boundary.

### Latest authenticated route sizes

From the latest production build:

| Route | First Load JS |
| --- | ---: |
| `/portfolio` | `167 kB` |
| `/pipeline/[id]/prism` | `196 kB` |
| `/scenarios` | `202 kB` |
| `/pipeline/[id]/financials` | `220 kB` |
| `/dashboard` | `181 kB` |
| `/ideas` | `184 kB` |
| `/settings` | `192 kB` |
| `/pipeline` | `230 kB` |

The route bundle work is materially better than before, but the app still pays a lot of **shared hydration and store coupling cost**.

---

## Findings

### 1. High: the authenticated app still hydrates through one provider bottleneck, but the shell is no longer blocked behind it

**Evidence**

- [components/providers/StoreProvider.tsx](/home/john/prismos/components/providers/StoreProvider.tsx) still blocks route content on a single `isHydrated` flag.
- [app/(app)/layout.tsx](/home/john/prismos/app/(app)/layout.tsx) now renders [components/shared/AppShell.tsx](/home/john/prismos/components/shared/AppShell.tsx) outside the store boundary, so navigation chrome no longer waits on store hydration.
- The first implementation pass moved feature-owned data out of global boot:
  - [components/scenarios/ScenarioPageContent.tsx](/home/john/prismos/components/scenarios/ScenarioPageContent.tsx) now owns scenario loading
  - [components/gates/GateReviewHistory.tsx](/home/john/prismos/components/gates/GateReviewHistory.tsx) now owns gate review loading
  - [components/post-launch/ValueRealizationDashboard.tsx](/home/john/prismos/components/post-launch/ValueRealizationDashboard.tsx) now owns post-launch review loading
- The provider now only waits for core startup work:
  - `loadPrismData()`
  - `loadPortfolioSettings()`
- Those core loads now run in parallel instead of serially.
- The same provider also owns DAL initialization, migration checks, toast side effects, and hydration completion.

**Why this matters**

- The app no longer pays the startup cost for scenarios/reviews on every authenticated route, which is a meaningful improvement.
- It still pays one coarse boot cost before authenticated route content can render.
- Route content still depends on one coarse hydration boundary instead of route-scoped data ownership.
- This makes route rendering feel heavier even after individual bundle reductions.

**Refactor opportunity**

- Split app boot into:
  1. **core app boot** (auth/session, DAL readiness, essential shared settings)
  2. **route-level data loading** for reviews, scenarios, and other specialized slices
- Replace the single global hydration gate with smaller route-aware boundaries.
- Continue moving “load everything” behavior out of the top-level provider unless the data is truly global.

**Priority**

- **Highest**

---

### 2. High: the store still carries two overlapping application models

**Evidence**

- [store/index.ts](/home/john/prismos/store/index.ts) combines both legacy slices and PrismOS slices into one Zustand store.
- A first compatibility boundary now exists in [store/legacy-hooks.ts](/home/john/prismos/store/legacy-hooks.ts), which centralizes legacy `projects` / `portfolioConfig` reads for several active surfaces instead of having those components reach directly into the raw app-store shape.
- The repo still includes:
  - legacy `projects` and `portfolioConfig` state via [store/project-slice.ts](/home/john/prismos/store/project-slice.ts) and [store/portfolio-slice.ts](/home/john/prismos/store/portfolio-slice.ts)
  - new `prismProjects`, `prismPortfolio`, and `portfolioSettings` via PrismOS slices
- Components still read from both worlds:
  - PrismOS surfaces use `prismProjects`
  - legacy compatibility surfaces still use `projects`, but active component consumers now reach them through `store/legacy-hooks.ts`

Examples:

- [components/shared/HealthStrip.tsx](/home/john/prismos/components/shared/HealthStrip.tsx), [components/reports/reports-page-client.tsx](/home/john/prismos/components/reports/reports-page-client.tsx), [components/project-detail/project-detail-drawer.tsx](/home/john/prismos/components/project-detail/project-detail-drawer.tsx), [components/prism/prism-drawer.tsx](/home/john/prismos/components/prism/prism-drawer.tsx), [components/ideas/ideas-page-client.tsx](/home/john/prismos/components/ideas/ideas-page-client.tsx), and [components/funding-pipeline/opportunity-detail-drawer.tsx](/home/john/prismos/components/funding-pipeline/opportunity-detail-drawer.tsx) now consume the legacy model through that compatibility layer rather than direct `useStore((state) => state.projects ...)` or `state.portfolioConfig` selectors.
- The second compatibility pass extended that same boundary to:
  - [components/reference/governance-page-client.tsx](/home/john/prismos/components/reference/governance-page-client.tsx)
  - [components/reference/infrastructure-page-client.tsx](/home/john/prismos/components/reference/infrastructure-page-client.tsx)
  - [components/reference/timeline-page-client.tsx](/home/john/prismos/components/reference/timeline-page-client.tsx)
  - [components/reference/funding-page-client.tsx](/home/john/prismos/components/reference/funding-page-client.tsx)
  - [components/governance/governance-page-client.tsx](/home/john/prismos/components/governance/governance-page-client.tsx)
  - [components/governance/event-form.tsx](/home/john/prismos/components/governance/event-form.tsx)
  - [components/risk/kpi-tracker.tsx](/home/john/prismos/components/risk/kpi-tracker.tsx)
  - [components/risk/risk-table.tsx](/home/john/prismos/components/risk/risk-table.tsx)
  - [components/risk/risk-matrix.tsx](/home/john/prismos/components/risk/risk-matrix.tsx)
- A third compatibility pass now covers the remaining active component consumers:
  - [components/impact/impact-page-client.tsx](/home/john/prismos/components/impact/impact-page-client.tsx)
  - [components/impact/impact-entry-form.tsx](/home/john/prismos/components/impact/impact-entry-form.tsx)
  - [components/impact/impact-ledger.tsx](/home/john/prismos/components/impact/impact-ledger.tsx)
  - [components/pipeline/kanban-view.tsx](/home/john/prismos/components/pipeline/kanban-view.tsx)
  - [components/pipeline/filter-bar.tsx](/home/john/prismos/components/pipeline/filter-bar.tsx)
  - [components/governance/meeting-prep.tsx](/home/john/prismos/components/governance/meeting-prep.tsx)
  - [components/project-detail/gate-decisions-tab.tsx](/home/john/prismos/components/project-detail/gate-decisions-tab.tsx)
  - [components/partners/partner-detail-drawer.tsx](/home/john/prismos/components/partners/partner-detail-drawer.tsx)
- The compatibility boundary now also covers the shared derived hook layer:
  - [hooks/use-filtered-projects.ts](/home/john/prismos/hooks/use-filtered-projects.ts)
- A first store-ownership pass now centralizes shared legacy writes in:
  - [store/legacy-domain-state.ts](/home/john/prismos/store/legacy-domain-state.ts)
  - consumed by [store/project-slice.ts](/home/john/prismos/store/project-slice.ts), [store/portfolio-slice.ts](/home/john/prismos/store/portfolio-slice.ts), [store/ideas-slice.ts](/home/john/prismos/store/ideas-slice.ts), and [store/governance-slice.ts](/home/john/prismos/store/governance-slice.ts)
- A first persistence-boundary pass now centralizes shared legacy DAL access in:
  - [store/legacy-domain-repo.ts](/home/john/prismos/store/legacy-domain-repo.ts)
  - consumed by [store/project-slice.ts](/home/john/prismos/store/project-slice.ts), [store/portfolio-slice.ts](/home/john/prismos/store/portfolio-slice.ts), [store/ideas-slice.ts](/home/john/prismos/store/ideas-slice.ts), and [store/governance-slice.ts](/home/john/prismos/store/governance-slice.ts)
- A duplicated-ownership pass now collapses governance/report state back into `portfolioConfig`:
  - [store/governance-slice.ts](/home/john/prismos/store/governance-slice.ts) now updates `portfolioConfig` directly instead of mirroring `governanceEvents` / `generatedReports` in top-level store state
  - [store/legacy-hooks.ts](/home/john/prismos/store/legacy-hooks.ts), [components/governance/governance-page-client.tsx](/home/john/prismos/components/governance/governance-page-client.tsx), and [components/reports/reports-page-client.tsx](/home/john/prismos/components/reports/reports-page-client.tsx) now read governance/report data from `portfolioConfig`
- A first PRISM write-path consolidation now centralizes the shared commit/persist tail in:
  - [store/prism-project-write.ts](/home/john/prismos/store/prism-project-write.ts)
  - consumed by [store/prism-evaluation-slice.ts](/home/john/prismos/store/prism-evaluation-slice.ts), [store/prism-financial-slice.ts](/home/john/prismos/store/prism-financial-slice.ts), [store/post-launch-review-slice.ts](/home/john/prismos/store/post-launch-review-slice.ts), and the main project update path in [store/prism-project-slice.ts](/home/john/prismos/store/prism-project-slice.ts)
- [components/dashboard/PrismDashboard.tsx](/home/john/prismos/components/dashboard/PrismDashboard.tsx) uses `prismProjects`
- [components/ideas/IdeasPageContent.tsx](/home/john/prismos/components/ideas/IdeasPageContent.tsx) uses PrismOS state

**Why this matters**

- The codebase has no single obvious source of truth for “project” and “portfolio” concepts.
- Refactors get riskier because seemingly similar features are backed by different state models.
- Performance work is harder because subscriptions and data flows are split across parallel domains.
- The new compatibility layer improves the situation by narrowing how active UI reaches the legacy model, but the underlying duplication still exists in the store.
- Active `app/`, `components/`, and `hooks/` consumers no longer reach directly into `state.projects` / `state.portfolioConfig`; those reads are now centralized in `store/legacy-hooks.ts`.
- Shared legacy writes are now starting to centralize as well, which makes the remaining duplication easier to see and reduce.
- Shared legacy persistence calls are starting to centralize too, which makes the remaining duplication easier to see and reduce.
- One duplicated legacy subdomain has now been collapsed back to a single source of truth, which reduces the number of top-level store surfaces that shadow `portfolioConfig`.
- The PRISM hot-write path is centralizing further, which reduces repeated persistence mechanics, removes the post-launch persistence correctness gap, makes the base project update flow share the same snapshotting/persist boundary as the higher-churn PRISM slices, and now debounces the shared storage/DAL write tail so rapid bursts no longer force one whole-project persistence write per intermediate edit.
- That means the next decision is no longer “which UI cluster should migrate next,” but whether the legacy domain should remain as an explicit compatibility package or be retired surface-by-surface from the remaining store slices and persistence layer.

**Refactor opportunity**

- Decide whether legacy `projects` features are:
  1. still strategic and need a deliberate compatibility layer, or
  2. effectively legacy and should be isolated or retired
- Create a migration plan to reduce dual-model ownership in the main app store.
- Keep migrating any remaining non-store consumers behind feature-scoped adapters instead of exposing both models broadly in `useStore`.
- Continue collapsing legacy writers behind explicit store-level helpers until the remaining mutation surface is small and obvious.
- Continue collapsing legacy DAL access behind explicit persistence helpers until the remaining repository touchpoints are small and obvious.
- Continue removing top-level store state that merely mirrors `portfolioConfig` subtrees so the remaining legacy ownership boundaries are explicit.
- Now that active `app/`, `components/`, and `hooks/` consumers are behind adapters, either isolate the legacy domain into a clearly-named compatibility module or begin retiring it surface by surface from the remaining store and DAL layers.
- Focus the next pass on the remaining legacy writers and persistence paths rather than one more UI migration sweep.

**Priority**

- **Highest**

---

### 3. High: hot-path PRISM edits still persist full nested project documents

**Evidence**

- [store/prism-evaluation-slice.ts](/home/john/prismos/store/prism-evaluation-slice.ts) mutates nested evaluation state inside `prismProjects`, then persists the full updated project.
- [store/prism-financial-slice.ts](/home/john/prismos/store/prism-financial-slice.ts) follows the same pattern for financial edits.
- These are high-frequency interaction paths: score changes, rater changes, cash flow edits, financial updates.
- A first mitigation now exists for scoring: rapid sub-factor edits are batched through `updatePrismRaterScoresBatch()` instead of forcing one project persistence write per click.
- A second mitigation now exists in the shared persistence tail: [store/prism-project-write.ts](/home/john/prismos/store/prism-project-write.ts) debounces localStorage and DAL writes and flushes on page hide, so repeated PRISM edits collapse to the latest persisted project snapshot instead of writing every intermediate state.
- A third mitigation now exists in the financial route itself: [components/financials/use-financial-modeling-session.ts](/home/john/prismos/components/financials/use-financial-modeling-session.ts) keeps ECV-form and cash-flow edits in a route-local buffer, recalculates optimistic financial outputs locally, and flushes one consolidated patch into `updateFinancials()`.
- A fourth mitigation now exists for AI-rater creation: `addPrismRaterWithScores()` consolidates the modal’s “add rater + attach scores” flow into one evaluation write, closing another remaining multi-write PRISM editor path.
- A fifth mitigation now exists for project-brief editing: `ProjectCanvas` now uses its existing local form state as the source of truth while typing and only flushes one consolidated canvas update on idle/unmount/page-hide.
- A sixth mitigation now exists for the legacy drawer scorer: rapid `CriteriaScoring` edits now collapse into one legacy-store scenario update per burst instead of recalculating `currentEvaluation` on every score-button click.
- A ninth mitigation now exists at the persistence layer (commit ad16225): `queueProjectsStorageWrite` short-circuits when the snapshot is identical to the last flushed snapshot, and `flushProjectDALWrites` now fires updates in parallel via `Promise.all` instead of awaiting them sequentially. Combined with the per-component debounced session hooks above, the PRISM write path is now ~zero-cost for no-op edit bursts.
- A seventh mitigation now exists for the legacy drawer financials editor: `FinancialsPanel` now buffers development/commercialization/discount-rate and cash-flow edits locally and flushes one `replaceScenarioFinancials()` update instead of recalculating `currentEvaluation` on every field event.
- An eighth mitigation now exists for the project detail route: `ProjectStatusActions` now participates in `ProjectDetailView`’s local draft session, so editing project status/stage combinations no longer fires an immediate project update ahead of the user’s explicit save.

**Why this matters**

- Small edits still write at the whole-project level once they flush.
- Score-entry bursts are better than before, the persistence tail now writes less often, the financial route no longer commits every intermediate field/cash-flow edit immediately, the AI-rater modal no longer performs a two-step evaluation write, the project brief no longer commits on each typing burst, the legacy PRISM drawer scorer/financial editor no longer recalculates on every input event, and the project detail editor now keeps status edits inside one save session, but the underlying persisted document is still the whole project.
- Nested mutable state increases rerender pressure and makes fine-grained memoization harder.
- This design is manageable for small data volumes but scales poorly as evaluations and financial history grow.

**Refactor opportunity**

- Normalize high-churn data such as PRISM evaluations and financial subdocuments.
- Extend route- or feature-scoped editing buffers beyond the scoring form to other hot interaction paths.
- Continue route-scoped buffering or more granular persistence for very frequent edits where correctness allows it; the scoring route, financial route, AI-rater flow, project brief, legacy drawer hot paths, and detail-route status editing are tighter now, so the next leverage point is persisting evaluations/financial subdocuments more granularly or tackling the remaining CSP inline-style exception.
- Continue consolidating repeated PRISM project-write mechanics so fewer slices own their own persistence plumbing.

**Priority**

- **High**

---

### 4. High: route entry pages still defer almost everything to large client entry components

**Evidence**

- [app/(app)/dashboard/page.tsx](/home/john/prismos/app/(app)/dashboard/page.tsx) mainly wraps [components/dashboard/PrismDashboard.tsx](/home/john/prismos/components/dashboard/PrismDashboard.tsx)
- [app/(app)/pipeline/page.tsx](/home/john/prismos/app/(app)/pipeline/page.tsx) mainly wraps [components/pipeline/PipelinePageContent.tsx](/home/john/prismos/components/pipeline/PipelinePageContent.tsx)
- [app/(app)/ideas/page.tsx](/home/john/prismos/app/(app)/ideas/page.tsx) mainly wraps [components/ideas/IdeasPageContent.tsx](/home/john/prismos/components/ideas/IdeasPageContent.tsx)
- [app/(app)/settings/page.tsx](/home/john/prismos/app/(app)/settings/page.tsx) mainly wraps [components/settings/SettingsTabs.tsx](/home/john/prismos/components/settings/SettingsTabs.tsx)

Representative file sizes:

- `components/settings/SettingsTabs.tsx` -> **51 lines** after decomposition into feature-owned tab modules
- `components/ideas/IdeasPageContent.tsx` -> **122 lines** after extracting the header, filter tabs, and Prism idea card surface
- `components/pipeline/PipelinePageContent.tsx` -> **157 lines**
- `components/dashboard/PrismDashboard.tsx` -> **203 lines**

**Why this matters**

- The App Router is present, but much of the architectural benefit is muted when route entries immediately hand off to large client surfaces.
- Static headers, structural layout, and some non-interactive copy could move back to server-rendered route shells.
- It encourages “page component as coordinator for everything” patterns.

**Refactor opportunity**

- Push static route chrome and explanatory content back into server components.
- Reduce client entry components to the actual interactive islands.
- Treat page-level filtering, modal state, and chart visibility as smaller client concerns instead of whole-page ownership.

**Priority**

- **High**

---

### 5. Medium: dashboard route ownership is cleaner, but some prop/store dual APIs still remain elsewhere

**Evidence**

- The first implementation pass moved the dashboard to a route-owned derived model:
  - [components/dashboard/PrismDashboard.tsx](/home/john/prismos/components/dashboard/PrismDashboard.tsx) now owns `filteredProjects`, KPI inputs, and portfolio health derivation.
  - [components/dashboard/PortfolioKpiCards.tsx](/home/john/prismos/components/dashboard/PortfolioKpiCards.tsx), [components/dashboard/Phase2KpiCards.tsx](/home/john/prismos/components/dashboard/Phase2KpiCards.tsx), [components/dashboard/PrismStageFunnelChart.tsx](/home/john/prismos/components/dashboard/PrismStageFunnelChart.tsx), [components/dashboard/InnovationTypePieChart.tsx](/home/john/prismos/components/dashboard/InnovationTypePieChart.tsx), and [components/dashboard/PortfolioBubbleChart.tsx](/home/john/prismos/components/dashboard/PortfolioBubbleChart.tsx) are now fully prop-driven for the dashboard path instead of re-subscribing to the store behind fallback logic.
- The next implementation pass applied the same route-owned pattern to the pipeline route:
  - [components/pipeline/PipelinePageContent.tsx](/home/john/prismos/components/pipeline/PipelinePageContent.tsx) now owns filter-option derivation and the filtered project list.
  - [components/pipeline/PipelineFilterBar.tsx](/home/john/prismos/components/pipeline/PipelineFilterBar.tsx), [components/pipeline/ProjectGridView.tsx](/home/john/prismos/components/pipeline/ProjectGridView.tsx), and [components/pipeline/PortfolioOnAPageView.tsx](/home/john/prismos/components/pipeline/PortfolioOnAPageView.tsx) now support prop-first inputs for that route path.
- Other reusable surfaces in the app still preserve mixed prop/store ownership, so the broader pattern is improved rather than fully eliminated.

**Why this matters**

- This is the same pattern already improved on `/scenarios`, `/portfolio`, `/dashboard`, and `/pipeline`.
- The remaining concern is no longer the main dashboard KPI/chart cluster, but the fact that other reusable surfaces still preserve store-coupled fallback paths or mixed ownership.
- This makes render behavior harder to reason about and slows future optimizations.

**Refactor opportunity**

- Continue phasing remaining chart/KPI/view components toward prop-first APIs where route owners already exist.
- Focus the next cleanup wave on larger monolithic route-entry containers now that the biggest duplicated route derivations have been reduced.
- Separate chart input computation from chart rendering.

**Priority**

- **Medium-high**

---

### 6. Medium: there are still dead or parallel dashboard surfaces that increase maintenance cost

**Evidence**

- A dead dashboard branch (`DashboardChartsSection` plus its unused legacy analytics children) existed alongside the live [components/dashboard/PrismDashboard.tsx](/home/john/prismos/components/dashboard/PrismDashboard.tsx) route path.
- That unused branch has now been removed from `components/dashboard/`.
- The repo still contains some overlapping concepts across legacy and PrismOS flows, but the clearly unused dashboard subtree is no longer contributing to that confusion.

**Why this matters**

- Removing clearly unused surfaces improves readability and lowers the chance of evolving the wrong component tree.
- It reduces the amount of “maybe still relevant” code an engineer has to mentally filter out while working in dashboard-related areas.

**Refactor opportunity**

- Continue auditing dashboard/reference areas for active route usage and actual product relevance.
- Delete or archive clearly superseded surfaces as soon as they become unowned.
- Consolidate shared chart shell patterns only among live components.

**Priority**

- **Medium**

---

### 7. Medium: route entry monoliths have been reduced, but some workflow dialogs are still heavier than they need to be

**Evidence**

- [components/settings/SettingsTabs.tsx](/home/john/prismos/components/settings/SettingsTabs.tsx) is no longer the prior 800-line monolith; it now acts as a thin tab shell over:
  - [components/settings/PortfolioSettingsTab.tsx](/home/john/prismos/components/settings/PortfolioSettingsTab.tsx)
  - [components/settings/DataManagementTab.tsx](/home/john/prismos/components/settings/DataManagementTab.tsx)
  - [components/settings/DisplayTab.tsx](/home/john/prismos/components/settings/DisplayTab.tsx)
  - [components/settings/AboutTab.tsx](/home/john/prismos/components/settings/AboutTab.tsx)
- [components/ideas/IdeasPageContent.tsx](/home/john/prismos/components/ideas/IdeasPageContent.tsx) is now a smaller route shell over:
  - [components/ideas/IdeasPageHeader.tsx](/home/john/prismos/components/ideas/IdeasPageHeader.tsx)
  - [components/ideas/IdeasFilterTabs.tsx](/home/john/prismos/components/ideas/IdeasFilterTabs.tsx)
  - [components/ideas/PrismIdeaCard.tsx](/home/john/prismos/components/ideas/PrismIdeaCard.tsx)
- [components/ideas/create-prism-project-from-idea.ts](/home/john/prismos/components/ideas/create-prism-project-from-idea.ts) now holds the shared idea-to-project builder that was previously duplicated.
- [components/ideas/IdeaReviewDialog.tsx](/home/john/prismos/components/ideas/IdeaReviewDialog.tsx) is now thinner as well:
  - review draft state lives in [components/ideas/useIdeaReviewDraft.ts](/home/john/prismos/components/ideas/useIdeaReviewDraft.ts)
  - tag editing lives in [components/ideas/IdeaReviewTagEditor.tsx](/home/john/prismos/components/ideas/IdeaReviewTagEditor.tsx)
  - decline flow UI lives in [components/ideas/IdeaDeclinePanel.tsx](/home/john/prismos/components/ideas/IdeaDeclinePanel.tsx)

**Why this matters**

- The settings and ideas route shells are both materially better shaped now, which confirms the feature-split approach works well here.
- The ideas review flow is no longer concentrated in one dense dialog file, which improves locality and makes the flow easier to evolve.
- The remaining concern is broader: a few workflow dialogs and editors across the app still mix orchestration, persistence triggers, and local draft state more than they need to.

**Refactor opportunity**

- Continue splitting by feature responsibility, not just JSX sections.
- Apply the same pattern used on `IdeaReviewDialog` and `PrismScoringView` to the next heavy dialog/editor surfaces.
- After the remaining heavy dialogs are reduced, revisit whether more static route shell content can move back toward server-rendered boundaries.

**Priority**

- **Medium**

---

### 8. Medium: the app still depends heavily on direct `useStore(...)` subscriptions across the component tree

**Evidence**

- Many components under `components/` are client components with direct Zustand subscriptions.
- A significant set of route and feature components subscribe directly to store state rather than receiving derived props from a nearer owner.
- This is especially visible across:
  - dashboard
  - pipeline
  - financials
  - prism
  - settings
  - legacy dashboard/reference areas

**Why this matters**

- It increases rerender surface area.
- It makes ownership ambiguous: route component, feature container, and leaf component can all behave like data controllers.
- It limits how much server/component boundary cleanup is possible without first clarifying data ownership.

**Refactor opportunity**

- Adopt a stronger rule:
  - route/container components own data reads
  - presentational/chart components receive props
- Reserve direct store reads in leaf components for truly local interaction state or isolated widgets.

**Priority**

- **Medium**

---

## Prioritized backlog

### Highest-value refactors

1. **Split global authenticated hydration**
   - Reduce `StoreProvider` to essential app boot only
   - Move specialized slice loading behind route or feature boundaries

2. **Continue rationalizing the dual store/domain model**
   - Extend the new compatibility boundary to remaining legacy consumers
   - Decide the future of legacy `projects` / `portfolioConfig`

3. **Normalize or isolate high-churn PRISM data**
   - Avoid whole-project persistence for hot scoring and financial editing paths

### Next wave

4. **Retire prop-first/store-fallback dual APIs where possible**
   - especially KPI/chart/view components that now have route-owned parents

5. **Reduce heavy workflow dialogs and editors**
  - start with `IdeaReviewDialog`

6. **Delete or quarantine superseded dashboard/legacy surfaces**
   - especially parallel analytics components that no longer drive active routes

### Strategic architecture work

7. **Define store ownership rules**
   - what is global
   - what is route-scoped
   - what is transient UI state only

8. **Create a phased server-component migration strategy**
   - move static shell and explanation content out of client entry files
   - preserve interactive islands only where required

---

## Recommended execution order

1. Continue migrating the remaining dashboard/impact/pipeline/governance legacy consumers behind the compatibility boundary
2. Decide whether the legacy domain remains strategic or should be isolated/retired
3. Revisit PRISM evaluation and financial persistence granularity
4. Retire prop-first/store-fallback dual APIs where route owners now exist
5. Reduce heavy workflow dialogs and editors, starting with `IdeaReviewDialog`
6. Clean up dead or parallel dashboard/reference surfaces

## Suggested success criteria

- Authenticated routes no longer require global loading of unrelated slices
- The active product surface uses one obvious project/portfolio model
- Large route entry components shrink materially in responsibility
- Chart and KPI components mostly receive precomputed props
- High-frequency edit paths stop persisting oversized nested project blobs on every small change
