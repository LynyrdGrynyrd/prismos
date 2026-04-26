# Portfolio Optimization — Tier 2 (NSGA-II Pareto frontier)

**Status:** Plan **v2** — locked after 3-agent critique (architect / scope-risk / cost-tier)
**Date:** 2026-04-26
**Predecessor:** [Tier 1 design](./2026-04-26-portfolio-optimization-design.md) (shipped as v0.3.0)
**Research base:** [Report 21 § Multi-Objective](../research/21-portfolio-optimization-algorithms.md) + 4 Phase-A research subagents (this cycle)

**Active scope:** Tier 2 **MVP** only — 2-objective Pareto frontier (ECV + Risk) + Recharts scatter + knee.
**Deferred to v0.4.1:** bucket-deviation objective, projected NPVI + financial-calculator refactor, parallel-coordinates SVG, M-D HSO recursion, 30-seed Wilcoxon validation harness.
**Tier 3** (stochastic SAA + CVaR) deferred indefinitely — separate cycle.

---

## What changed from Plan v1

Three parallel critique agents (architect / scope-risk / cost-tier) converged on the same diagnosis: v1 was **3-4× the surface area of Tier 1**, masquerading as a 1.4× cycle. v2 takes the MVP carve-out and applies the architect's must-fixes:

| # | Change | Source | Effect |
|---|--------|--------|--------|
| C1 | **Cut to 2 objectives (maxECV + minRisk)** for v0.4.0; defer bucket+NPVI to v0.4.1 | scope-risk | Eliminates T2-H, T2-I, G3, dashboard-NPVI blast-radius, P0 spec issue |
| C2 | **Cut parallel-coordinates entirely** for v0.4.0; defer to v0.4.1 toggle | scope-risk + cost-tier | Saves T2-N (75 min) + parcoords portion of T2-O |
| C3 | **2D fast-paths only** for hypervolume + knee-point — no M-D recursion | scope-risk | T2-C drops 60 min; T2-E drops 15 min; bundle stays under 15 KB |
| C4 | **Drop Mulberry32 PRNG** — use `Math.random` in prod, `vi.spyOn(Math, 'random')` in tests | scope-risk | Saves ~15 LOC + 1 test gate; PRNG quality is non-load-bearing for NSGA-II mutation |
| C5 | **Drop 30-seed Wilcoxon** — per-seed equality on ZDT1 + ≤5% HV gap is sufficient | scope-risk + architect | Saves ~45 min; "wrong-but-plausible" is mitigated by property tests instead |
| C6 | **5-state cascade** (idle/loading/error/no-projects/done) — drop `no-converge` and `degenerate` (don't fire in 2-obj case) | architect + scope-risk | Trims T2-M + T2-O |
| C7 | **Pareto types in `lib/optimizer-types.ts`** with `version: 1` Zod (NEW step T2-K0) — extends `ScenarioAlgorithmSchema` to add `'nsga2'` | architect | Forward-compat for saved scenarios; matches Tier 1 precedent |
| C8 | **Single dynamic-import boundary** — UI imports the wrapper only; core rides along in same chunk | architect | Documented in T2-M; prevents future "optimization" splits |
| C9 | **Greedy-by-PI + MILP plotted as labeled reference points** on the Pareto scatter | architect | Strengthens Cooper-extending demo narrative — user sees where Cooper's recommended pick lands |
| C10 | **Constraint-repair strategy specified up front** — penalty in fitness for budget violation; mutex/prereq honored via greedy-removal repair | architect + scope-risk | Eliminates the load-bearing-but-unspecified P0 |
| C11 | **Knee-point Cooper-positioning lockdown** — forbidden phrasings + required disclaimer + risk-register entry | architect (saving catch) | Same caliber catch as Tier 1's "Cooper-extending" framing fix |
| C12 | **No-self-domination property test + production sanity invariant** | scope-risk | Mitigates the "wrong-but-plausible" failure mode |
| C13 | **Cost-tier downgrades** — T2-C, T2-M Opus→Sonnet (specs locked); T2-D Sonnet→Haiku (analytical fixtures) | cost-tier | Opus budget: 7h → 3h |
| C14 | **Re-parallelization** — start T2-A concurrent with G1; T2-J runs parallel to T2-K (independent) | cost-tier | Wall-clock: 10-11h → ~6-7h |
| C15 | **Demo-narrative artifact** — `docs/demo/cooper-narrative.md` 3-pane (Cooper teaches → MILP adds → Pareto extends) | scope-risk | Reserves time so the demo isn't an afterthought |
| C16 | **Bundle-budget gate (G2) is a measurement, not a fail** — ≤15 KB target, Web Worker fallback if exceeded | architect | Forces scope discipline without scope-jenga |

---

## Cooper positioning (LOCKED — Tier 1 precedent + knee-point disclaimer)

**Required UI framing:**

> "Greedy-by-PI is Cooper's recommended single-objective method. MILP exposes the optimality gap. **NSGA-II surfaces the multi-objective Pareto frontier — the set of portfolios where you cannot improve one objective without hurting another.** Use it when ECV alone doesn't capture the trade-offs you care about."

**Required knee-point disclaimer (every UI surface where the knee appears):**

> "Knee = perpendicular-distance-from-extremes-chord (Das 1999). One geometric heuristic among several knee-selection methods; not a Cooper-published recommendation."

**Forbidden phrasings:**
- ❌ "NSGA-II improves on MILP" (different problem class)
- ❌ "Optimal portfolio" without the multi-objective qualifier
- ❌ "The knee point is the recommended portfolio" (it's a geometric construct)
- ❌ "Cooper recommends NSGA-II / Pareto / knee selection" (he doesn't publish on any of these)

**Required code-side tags:**
- `[PrismOS-original]` JSDoc on `portfolioRiskScore`, `findKnee`, `optimizeNsga2Portfolio` wrapper
- `[verified]` JSDoc with primary citations (Deb 2002, Das 1999, Zitzler 1999) on algorithm cores
- `[verified]` Cooper-axis citation (Cooper & Edgett 2001 Ch. 5) on the risk objective

---

## Verification gates (must close before code lands)

Mirrors Tier 1's G1-G4 pattern. **G3 dropped** (NPVI deferred). **G1 trimmed** to ZDT1 only.

| Gate | Subject | Model | Output | Effort |
|------|---------|-------|--------|--------|
| **G1** | NSGA-II reference solve in pymoo | Sonnet | Python script + `lib/__tests__/fixtures/pymoo-reference/zdt1-seed-{0..2}.json` (3-seed reference data; per-seed equality + HV/IGD numbers) | 30 min |
| **G2** | Bundle-budget **measurement** (not gate) | Haiku | `docs/architecture/dependency-audit.md` measurement entry: NSGA-II + HSO-2D + IGD + knee-point bundle weight in KB minified. **Target ≤15 KB; if exceeded, fallback decision: ship as-is + add Web Worker in v0.4.1** | 30 min |
| **G4** | Dependency-audit ledger update | Haiku | Append rejected libs (`nsga2`, `nsga-ii`, `@oraclaw/evolve`, `parcoord-es`, `@nivo/parallel-coordinates`, `react-parallel-coordinates`) with reasons. **No new runtime deps in Tier 2 v0.4.0.** | 20 min |

All gates run in parallel. Wall-clock: 30 min (longest = G1 or G2).

---

## Constraint-repair strategy (LOCKED — was P0 in v1)

NSGA-II 0/1 chromosomes can produce infeasible portfolios under any of the Tier 1 constraint types. v0.4.0 strategy:

| Constraint type | Repair strategy | Rationale |
|-----------------|-----------------|-----------|
| **budget** | **Penalty in fitness** — `riskScore += k × max(0, totalCost − budget)`, `k = 10 × max(ECV)`. Selection pressure pushes infeasible offspring out. | Standard EMO practice; avoids biasing repair toward greedy-by-cost |
| **mutex** | **Greedy-keep-highest-PI repair** — if N projects in a mutex group selected, keep the one with highest PI, deselect rest | Honors Tier 1 semantics; deterministic |
| **prerequisite** | **Cascade-deselect** — if `dependent` selected without `requires`, deselect `dependent` | Preserves chromosome validity post-mutation |
| **strategicBucket** | **Not enforced in v0.4.0** — bucket constraint is encoded as the bucket-deviation OBJECTIVE in v0.4.1, not a hard constraint | Avoids double-encoding (objective vs. constraint) |
| **gateStageCap** | **Penalty in fitness** — same shape as budget penalty | Soft cap consistent with budget |

Document this in `lib/optimizer-nsga2-portfolio.ts` JSDoc + a Cooper-citation note about why we use penalty-not-repair for budget (preserves Pareto-front diversity).

---

## Tier 2 step table (v2 — MVP)

### Phase 1 — Algorithm cores (after gates close; T2-A may start concurrent with G1)

| # | Step | Files | Model | Why this tier | Effort |
|---|------|-------|-------|---------------|--------|
| **T2-A** | Hand-roll NSGA-II core: fast-non-dominated-sort, crowding-distance (∞ at boundaries), binary-tournament select-by-rank-then-crowding, SBX crossover, polynomial mutation, elitist (μ+λ) survival. Use `Math.random` (mocked in tests). | `lib/optimizer-nsga2.ts` (new) | **Opus** | Domination-count off-by-one + crowding-distance ∞-boundary traps are the textbook bug class. The pymoo oracle catches *statistical* drift but not all *structural* bugs (e.g., a missing front-0 promotion still produces a valid-looking Pareto). | 150 min |
| **T2-B** | NSGA-II tests: per-seed equality vs pymoo on ZDT1 (3 seeds from G1); ≤5% HV gap; ≤10% IGD gap on ZDT1 analytical front; **property test: no point in `dominated` actually dominates any point in `frontier`**; determinism test (same seed → same front). | `lib/__tests__/optimizer-nsga2.test.ts`, `lib/__tests__/fixtures/pymoo-reference/` | Sonnet | Test-shape work with the oracle in hand. | 75 min |
| **T2-C** | 2D hypervolume (sweep algorithm, ~30 LOC) + IGD (~15 LOC). Reference point per Ishibuchi 2018: `r = nadir × 1.1` on normalized objectives. **No M-D HSO recursion** (deferred to v0.4.1 only if 3+-objective case ever ships). | `lib/optimizer-quality-indicators.ts` (new) | Sonnet | Locked algorithm + locked reference-point rule + analytical fixture in T2-D = oracle-bounded search space. **Downgraded from Opus per cost-tier review.** | 45 min |
| **T2-D** | Quality-indicator unit tests: closed-form HV on 3-point 2D fronts (analytical); IGD on ZDT1 against `f₂ = 1 - √f₁`. | `lib/__tests__/optimizer-quality-indicators.test.ts` | Haiku | Pre-derived analytical fixtures from research. **Downgraded from Sonnet per cost-tier review.** | 45 min |
| **T2-E** | 2D knee-point detector: perpendicular distance from extremes chord (Das 1999), normalized to [0,1] before distance. **2D fast-path only.** | `lib/optimizer-knee-point.ts` (new) | Sonnet | Well-bounded ~30 LOC; the normalize-before-distance trap is easy to test. | 30 min |
| **T2-F** | Knee-point tests on synthetic convex / concave / linear fronts + the ZDT1 front. Includes the normalize-before-distance regression test. | `lib/__tests__/optimizer-knee-point.test.ts` | Haiku | Pure data-shape tests. | 30 min |

### Phase 2 — Portfolio objective wrap (after Phase 1 green)

| # | Step | Files | Model | Why | Effort |
|---|------|-------|-------|-----|--------|
| **T2-G** | `portfolioRiskScore(projects)` — `Σ(1 - probabilityPositive)` per project, with `ecv`-sign fallback for projects without Monte Carlo. Pure. Tagged `[PrismOS-original]` (Cooper-axis-derived per Cooper & Edgett 2001 Ch. 5). | `lib/portfolio-objectives.ts` (new) | Sonnet | Domain-judgment work, research-locked metric. | 30 min |
| **T2-J** | Unit tests for `portfolioRiskScore` — happy path with MC, fallback path without MC, mixed-portfolio bias check, empty-portfolio = 0. | `lib/__tests__/portfolio-objectives.test.ts` | Haiku | Coverage closure on 1 pure function. | 30 min |
| **T2-K0** | Extend `lib/optimizer-types.ts`: add `ParetoPointSchema`, `ParetoResultSchema`, `ParetoDiagnosticsSchema` (HV, IGD, generations, runtimeMs, seed, normalizationBasis), and extend `ScenarioAlgorithmSchema` `enum(['greedy', 'milp', 'milp-scenario-mean', 'nsga2'])`. All `version: 1`. | `lib/optimizer-types.ts` (modify) | Sonnet | Architect must-fix MF-1 — types shared across module boundaries belong here, not inlined in the wrapper. | 20 min |
| **T2-K** | `lib/optimizer-nsga2-portfolio.ts` — wraps `optimizer-nsga2` for the **2-objective** portfolio problem [maxECV, minRisk]. Encodes selection as binary vector. **Plots greedy-by-PI + MILP-optimal solutions as labeled reference points** in the diagnostics so T2-M can render them on the scatter (architect catch C9). Implements constraint-repair strategy per the table above. Returns `ParetoResult` from `optimizer-types.ts`. | New file | **Opus** | 4-objective→2-objective shrink helps but sign-and-normalization still needs first-pass care, AND constraint-repair correctness on mutex/prereq is novel-design with no prior PrismOS precedent. | 60 min |
| **T2-L** | Portfolio-NSGA tests on PrismProject fixtures: empty/degenerate cases, MILP-on-frontier sanity check, greedy-on-frontier reference, no-self-domination property test, mutex-honored test, prereq-honored test. | `lib/__tests__/optimizer-nsga2-portfolio.test.ts`, extend `lib/__tests__/fixtures/optimizer-projects.ts` (require explicit `monteCarlo` per architect note) | Sonnet | Fixture design + non-trivial assertion shape. | 60 min |

### Phase 3 — UI surface (after Phase 2 green)

| # | Step | Files | Model | Why | Effort |
|---|------|-------|-------|-----|--------|
| **T2-M** | `ParetoFrontierView.tsx` — Recharts `<ScatterChart>` with `<Scatter line lineType="joint">` for the frontier, `<ReferenceDot>` + custom star shape for the knee callout (color+icon a11y), gray dominated points, **labeled reference dots for greedy-by-PI and MILP-optimal**, click → portfolio-detail panel. **5-state cascade**: idle/loading/error/no-projects/done (`done` carries `diagnostics.warning` for "front collapsed to 1 point"). Required knee-point disclaimer chip. **Single dynamic-import boundary** via `await import('@/lib/optimizer-nsga2-portfolio')` + scheduler yield (mirror Tier 1 pattern). Cooper-extending framing copy from this doc. | `components/scenarios/ParetoFrontierView.tsx` (new) | Sonnet | Cascade taxonomy + visual spec + Cooper-extending copy + knee disclaimer all locked in this doc. Sonnet authoring against the locked spec + Tier 1's `OptimizerCompareCard.tsx` precedent. **Downgraded from Opus per cost-tier review.** | 75 min |
| **T2-O** | Component tests: empty-state, run-button gating, knee-highlighting + disclaimer presence (snapshot), greedy/MILP reference dots present, vitest-axe (color+icon). | `components/scenarios/__tests__/ParetoFrontierView.test.tsx` | Sonnet | Test-shape + a11y. | 45 min |
| **T2-P** | Wire `ParetoFrontierView` into `ScenarioPageContent.tsx` directly under `<OptimizerCompareCard>`. Dynamic-import boundary identical to Tier 1. | `components/scenarios/ScenarioPageContent.tsx` (modify) | Haiku | Trivial integration. | 15 min |

### Phase 4 — Closeout

| # | Step | Files | Model | Why | Effort |
|---|------|-------|-------|-----|--------|
| **T2-DEMO** | `docs/demo/cooper-narrative.md` — 3-pane sequence: (1) Cooper teaches greedy-by-PI ranking, (2) MILP adds constraint expressiveness + optimality gap, (3) NSGA-II extends Cooper when ECV alone undersells trade-offs. Screenshots optional v0.4.x. | `docs/demo/cooper-narrative.md` (new) | Sonnet | Demo-narrative artifact must exist before merge so the Cooper-positioning work isn't an afterthought. | 30 min |
| **T2-Q** | Append [0.4.0] entry to `CHANGELOG.md`; bump version in `package.json`, `components/settings/settings-constants.ts`, `components/shared/Sidebar.tsx`; update SettingsTabs version test. Update `docs/ROADMAP.md` Phase 5 note. Append work_journal_v2.md entry. | 6 files (modify) | Haiku | Mechanical doc work. | 30 min |
| **T2-R** | Full test suite + production build + commit chain (feat: NSGA-II 2-objective Pareto Tier 2 MVP; chore: release v0.4.0). | n/a | Haiku | Verify-and-ship. | 20 min |

---

## Total

| Phase | Steps | Critical-path effort | Notes |
|-------|-------|----------------------|-------|
| Gates | G1, G2, G4 | 30 min (parallel) | T2-A may start concurrent |
| Phase 1 | T2-A→F | 225 min critical (T2-A + T2-B serial; C/D/E/F bundled in parallel) | |
| Phase 2 | T2-G, T2-J, T2-K0, T2-K, T2-L | 165 min critical (T2-G + T2-K0 + T2-K + T2-L; T2-J parallel) | |
| Phase 3 | T2-M, T2-O, T2-P | 135 min serial | |
| Phase 4 | T2-DEMO, T2-Q, T2-R | 80 min (T2-DEMO parallel with Phase 3) | |

**Wall-clock with parallelism: ~6.5-7h** (one focused session).
**Wall-clock if fully serial: ~13h** (~1.5 days).

---

## Dependency graph (v2 parallelism)

```
                   ┌── G1 (pymoo, 30min) ─────┐
START ────────────►├── G2 (bundle, 30min) ────┤── (gates close, 30min wall)
                   └── G4 (dep audit, 20min) ─┘
        │
        │ (T2-A may start concurrent with G1)
        ▼
PHASE 1 (parallel-bundled within):
   ┌─── T2-A (NSGA-II core, OPUS, 150min) ── T2-B (tests, SONNET, 75min) ─┐
   ├─── T2-C (HV+IGD, SONNET, 45min) ─────── T2-D (tests, HAIKU, 45min) ──┤
   └─── T2-E (knee, SONNET, 30min) ───────── T2-F (tests, HAIKU, 30min) ──┘
   Critical path = T2-A + T2-B = 225min
        │
        ▼
PHASE 2:
   ┌─── T2-G (risk, SONNET, 30min) ─── T2-J (tests, HAIKU, 30min) ─┐
   └─── T2-K0 (types, SONNET, 20min) ─ T2-K (wrap, OPUS, 60min) ── T2-L (tests, SONNET, 60min)
   Critical path = T2-K0 + T2-K + T2-L = 140min
   (T2-G/J runs parallel; T2-DEMO can also start here in parallel)
        │
        ▼
PHASE 3:
   T2-M (Pareto view, SONNET, 75min) ── T2-O (tests, SONNET, 45min) ── T2-P (wire-in, HAIKU, 15min)
   Critical path = 135min
        │
        ▼
PHASE 4:
   T2-DEMO (parallel with Phase 3 if started early) ── T2-Q (release docs, HAIKU, 30min) ── T2-R (verify+ship, HAIKU, 20min)
```

**Critical path:** Gates → T2-A → T2-B → T2-K0 → T2-K → T2-L → T2-M → T2-O → T2-P → T2-Q → T2-R ≈ **6h 30min**.

---

## Model-tier summary (v2)

| Tier | Steps | Total min | Cost rationale |
|------|-------|-----------|----------------|
| **Opus** | T2-A, T2-K | 210 | NSGA-II domination/crowding traps + 4-obj→2-obj wrap with novel constraint-repair design. The two genuinely-unbounded-search tasks. |
| **Sonnet** | T2-B, T2-C, T2-E, T2-G, T2-K0, T2-L, T2-M, T2-O, T2-DEMO, G1 | 470 | Test-shape work, locked-spec UI authoring, locked-algorithm impl with oracle, types extension, demo narrative |
| **Haiku** | T2-D, T2-F, T2-J, T2-P, T2-Q, T2-R, G2, G4 | 220 | Mechanical / verify-and-ship / pure-fixture tests |

**Cost shift vs Plan v1:** Opus 7h → **3.5h** (50% reduction). Total agent-min unchanged because re-parallelization absorbed the Opus→Sonnet cost into wall-clock.

**Cost shift vs Tier 1:** Tier 1 used 0 Opus min (yalps-driven). Tier 2 v2 uses 3.5h Opus on the two genuinely-novel correctness tasks. This is the right place to spend Opus tokens.

---

## Out of scope (explicit — v0.4.0 only)

Cut from v0.4.0, deferred to v0.4.1+:

- **Bucket-deviation objective** (T2-H from v1)
- **Projected NPVI objective + `calculateNpvi` `referenceDate` refactor** (T2-I from v1) — requires its own G3 sign-off cycle
- **Parallel-coordinates SVG view** (T2-N from v1) — toggle behind feature flag in v0.4.1
- **M-D HSO hypervolume recursion** — only if 3+-objective case ever ships
- **30-seed Wilcoxon validation harness** — per-seed-equality on ZDT1 sufficient for v0.4.0
- **DTLZ2 reference fixtures** — ZDT1 only for v0.4.0 (deferred unless 3+ obj case)
- **Mulberry32 seeded PRNG** — `Math.random` + `vi.spyOn` in tests is sufficient
- **Saving Pareto runs as scenarios** — v0.4.x feature; needs UX design (which point becomes "the saved scenario"?)
- **Server-side `/api/dal/optimize` route** — Tier 1 stub already reserves the path; not wired in Tier 2
- **Web Worker for NSGA-II** — only if G2 measurement shows main-thread block > 200ms

Cut indefinitely:

- **Tier 3 stochastic SAA + CVaR** — separate cycle
- **NSGA-III for 5+ objectives** — no current need
- **Auto-apply Pareto recommendations** — informational only, mirrors Tier 1
- **Real-time interactive frontier** (slider drag → live update) — defer to feedback

---

## Risk register (v2)

| Risk | Mitigation |
|------|------------|
| NSGA-II off-by-one in fast-non-dominated-sort | T2-A Opus-tier; T2-B per-seed equality vs pymoo on ZDT1 |
| Crowding-distance ∞-assignment trap at front boundaries | T2-A correctness comment + T2-B reference-comparison test |
| Hypervolume reference-point selection wrong | T2-C uses Ishibuchi 2018 `r = 1.1×nadir`; T2-D analytical-3-point unit test |
| **Knee-point misread as "Cooper recommends this portfolio" → Cooper-relationship damage** | **T2-M mandatory disclaimer chip; vitest-axe + snapshot in T2-O assert disclaimer presence; knee export `[PrismOS-original]` JSDoc** |
| **"Wrong-but-plausible" Pareto frontier** (no user baseline expectation) | **T2-B no-self-domination property test; production sanity invariant in `optimizer-nsga2-portfolio.ts` (`if (frontier.length === 0 && projects.length > 0) throw`)** |
| Constraint-repair strategy ambiguous | LOCKED in this doc + T2-K JSDoc (penalty for budget/gateStageCap; greedy-keep-PI for mutex; cascade-deselect for prereq) |
| `Math.random` non-determinism breaks CI | T2-B uses `vi.spyOn(Math, 'random')` with seedrandom-shim; production uses `Math.random` |
| Pareto frontier UX incomprehensible to first-time users | T2-DEMO 3-pane Cooper-narrative artifact; T2-M ships scatter+knee+greedy+MILP labeled reference points so the user can read "Cooper's pick is here, MILP's pick is here, here's what the trade-off looks like" |
| Bundle weight bloat | G2 measures up-front (target ≤15 KB); fallback decision documented (Web Worker in v0.4.1 if exceeded) |
| Recharts `<Scatter line lineType="joint">` misbehaves with our data shape | T2-M sorts frontier by X explicitly; T2-O renders the line in a snapshot test |
| Pymoo cross-validation install fails on contributor's machine | G1 ships pymoo reference outputs as committed JSON fixtures; contributors don't need pymoo to run TS tests |
| `glpk.js` GPL trap re-tripped | G4 ledger refresh; CLAUDE.md `## Dependency policy` already in place |
| User wants 4 objectives later → 2-obj decision blocks the path | `optimizer-nsga2-portfolio.ts` returns N-objective shape; only the wrapper is hardcoded to 2; v0.4.1 adds objectives by extending the wrapper, not the core |
| Greedy/MILP reference dots clutter the scatter | T2-M renders them with distinct shape (square for greedy, diamond for MILP) and a "Hide baselines" toggle |

---

## Provenance

This plan was produced by:

1. **4 parallel research subagents** (Phase A) — JS NSGA-II ecosystem audit (caught: no viable library), risk-objective formalization (caught: NPVI P0), knee-point + hypervolume + IGD method verification, Recharts Pareto-viz patterns. All citations tagged `[verified DOI/URL]` / `[unverified]` / `[PrismOS-original]` / `[engineering judgment]`.
2. **Plan v1 draft** — full 4-objective + parcoords + Wilcoxon + Mulberry32 ambition.
3. **3 parallel critique subagents** (Phase C) — architect (NEEDS-REVISION; caught knee-point Cooper slip + types-in-wrong-file + NPVI blast radius + greedy-on-frontier insight), scope-risk (TRIM-TO-MVP; caught 3-4× over-scope + parcoords cut + Wilcoxon cut + Mulberry32 cut + 4-obj→2-obj cut), cost-tier (OVER-SPENDS-ON-OPUS; caught 3 of 5 Opus assignments downgradeable, plus 2 Sonnet→Haiku, plus parallelism reordering for ~135 min wall-clock savings).
4. **Plan v2 revision** — incorporated 16 changes (C1-C16) from the critique team.

The Tier 1 cycle's `npm view` verification gates caught 2 hallucinated package names from research agents in real time. Same gates apply here (G4 dependency-audit ledger).

---

## Decision summary for execution

**Ship v0.4.0 as 2-objective MVP** (ECV + Risk) with scatter+knee+greedy+MILP reference dots. **Use it for two weeks**, write down what's confusing or missing, then plan v0.4.1 based on actual evidence (parcoords / NPVI / bucket / 4-obj) rather than plan ambition.

**Critical path: ~6.5-7h.** Opus budget: 3.5h on the two genuinely-novel correctness tasks (T2-A NSGA-II core, T2-K wrap with novel constraint-repair). Everything else is Sonnet against locked specs / oracle tests / Tier 1 precedent files.
