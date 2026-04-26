# Portfolio Optimization — Tier 2 (NSGA-II Pareto frontier)

**Status:** Plan **v3** — locked after TWO rounds of agent critique
**Date:** 2026-04-26
**Predecessor:** [Tier 1 design](./2026-04-26-portfolio-optimization-design.md) (shipped as v0.3.0)
**Research base:** [Report 21 § Multi-Objective](../research/21-portfolio-optimization-algorithms.md) + 4 Phase-A research subagents

**Active scope:** Tier 2 **MVP** — 2-objective Pareto frontier (**ECV + Bucket-Deviation**) + Recharts scatter + knee.
**Deferred to v0.4.1:** Risk objective, projected NPVI + financial-calculator refactor, parallel-coordinates SVG, M-D HSO recursion, 30-seed Wilcoxon validation harness.
**Tier 3** (stochastic SAA + CVaR) deferred indefinitely.

---

## What changed from Plan v2 (round-2 critique)

A second critique team (implementation-feasibility / test-strategy / Cooper-demo audience) surfaced 16 issues that survived round 1. The single most consequential: **the audience reviewer caught that ECV-vs-Risk double-counts probability data already inside ECV** — an axis selection no disclaimer chip can paper over.

| # | Change | Source | Effect |
|---|--------|--------|--------|
| **V3-1** | **SWAP OBJECTIVE: ECV+Risk → ECV+Bucket-Deviation.** Bucket Deviation IS Cooper (Pillar 2 of Cooper & Edgett 2001 portfolio framework); Risk-as-axis double-counts probability data already in ECV via Ps/Pt/Pc | demo-audience | Eliminates audience-killing concern. Demo narrative becomes concrete: "the actual portfolio-balance trade-off curve." Risk objective defers cleanly alongside NPVI to v0.4.1 |
| V3-2 | **Inject `rng: () => number` parameter** through NSGA-II core + operators. Add `mulberry32` (8 LOC) as test-only helper (`lib/__tests__/test-helpers/mulberry32.ts`); production code never imports it | impl-feasibility | Eliminates `vi.spyOn(Math, 'random')` flakes (12k+ calls/run); ships zero PRNG dep |
| V3-3 | **NSGA-II core takes generic `crossover` and `mutate` callbacks**; T2-K supplies binary uniform-crossover + bit-flip-mutation. SBX/polymut deferred (real-coded only) | impl-feasibility | Eliminates real→binary decode complexity; T2-A actually drops ~25 LOC |
| V3-4 | **Lock operator order in T2-A JSDoc**: `crossover → mutation → repair → fitness-eval`. Direct unit test on the repair function | impl-feasibility + test-strategy P0 | Prevents silent regression from order swap |
| V3-5 | **Move greedy + MILP reference-dot computation from T2-K to T2-M** (UI). Reverses architect catch C9 from v2 | impl-feasibility | Prevents YALPS being pulled into NSGA-II chunk via wrapper transitively importing optimizer-milp |
| V3-6 | **Knee detector adds concavity-detection branch** — returns `null` when front is concave/near-linear; T2-M renders "no knee detected" message instead of confident star | impl-feasibility | Prevents Cooper-positioning damage on concave fronts (algorithm returns *a* point but visually there's no knee) |
| V3-7 | **Export `fundableProjects` from `optimizer-milp.ts`**; T2-K reuses it for cross-algorithm consistency. Greedy in `scenario-engine.ts` is also reconciled to use it | impl-feasibility | Prevents "greedy lands ABOVE Pareto frontier" via mismatched fundable filters |
| V3-8 | **Determinism invariants locked** in T2-A JSDoc subsection: stable-sort tiebreakers (project.id lex ascending), eval-before-sort, no `Set` iteration for stochastic decisions, repair tiebreakers | impl-feasibility | Prevents "passes locally, fails in CI / on contributor's Node version" class |
| V3-9 | **Test additions (P0)** — frontier-cardinality + set-coverage vs pymoo (HV alone misses 30%-of-front bugs); crowding-distance ∞-position direct unit test; repair-operator unit; Math.random canary in separate file | test-strategy | Catches the 4 dominant "wrong-but-plausible" bug classes |
| V3-10 | **Knee disclaimer reworded** from legalistic to user-educational: "★ marks the steepest trade-off knee — past this point, ECV gains require disproportionate bucket drift. Visual aid, not a recommendation." Das 1999 citation moves to JSDoc only | demo-audience | Removes "not a Cooper-published recommendation" phrase that audience-reads as "this is operating outside the framework you trust" |
| V3-11 | **T2-DEMO bumped from 30min Sonnet to 90min Sonnet + 30min Opus.** Starts in parallel with Phase 1, not Phase 3. Demo fixture locked in `lib/__tests__/fixtures/cooper-demo-portfolio.ts` with snapshot test guarding the LinkedIn-screenshot output | demo-audience | Demo-narrative artifact is the unit-of-work for a Cooper-LinkedIn-DM-grade demo — not a 30-min afterthought |
| V3-12 | **Replace "2-week timer" with single anchor event**: "Pareto run on actual GAC Q2 portfolio review on [date]; that drives v0.4.1." Add localStorage usage counter (~10 LOC) as secondary signal | demo-audience | 2-week window catches zero quarterly Stage-Gate reviews; produces zero feedback signal |
| V3-13 | **All 5 cascade states + `done.warning` substate enumerated in T2-O** (idle/loading/error/no-projects/done + done.warning for 1-point frontier collapse) | test-strategy | Cascade taxonomy must be tested per-state, not aggregated |
| V3-14 | **Pymoo fixtures get version header + actionable failure messages** (e.g. "HV gap 6.2% exceeds 5% on seed 1; likely causes: front-promotion off-by-one, ref-point normalization, missing elitism in survival") | test-strategy | Saves ~30 min debug per failure |
| V3-15 | **Recharts `<ResponsiveContainer>` jsdom mock** noted in T2-O alongside Radix-Select trap precedent | test-strategy | Prevents Tier 1's "Radix-Select-in-jsdom" pattern recurrence |
| V3-16 | **Time budget recalibrated**: +30min impl (T2-E +15, T2-B +15), +120min tests, +90min demo. Critical path: ~6.5-7h → **~9-9.5h**. Still one focused day, less comfortable | all three | Honest sizing; the Tier 1 17-test discipline is load-bearing for the PrismOS narrative |

**Round 1 (architect/scope-risk/cost-tier) catches preserved from v2.** Round 2 builds on top of them.

---

## Cooper positioning (LOCKED — round 2 reframe)

**Required UI framing:**

> "Greedy-by-PI is Cooper's recommended single-objective method. MILP exposes the optimality gap. **NSGA-II surfaces the Cooper Strategic-Buckets trade-off curve — every portfolio along the frontier is a different answer to 'how much ECV are you willing to give up to stay on your bucket targets?'** Use it when the highest-ECV portfolio drifts too far from your strategic mix."

**Required knee-point disclaimer (every UI surface where the knee appears):**

> "★ marks the steepest trade-off knee — past this point, ECV gains require disproportionate bucket drift. Visual aid, not a recommendation."

(Das 1999 citation lives in JSDoc only — see V3-10.)

**Forbidden phrasings:**
- ❌ "NSGA-II improves on MILP" (different problem class)
- ❌ "Optimal portfolio" without the multi-objective qualifier
- ❌ "The knee point is the recommended portfolio" (it's a geometric construct)
- ❌ "Cooper recommends NSGA-II / Pareto / knee selection" (he doesn't publish on any of these)
- ❌ "Not a Cooper-published recommendation" in user-facing copy (audience reads as "operating outside the framework you trust" — keep it in JSDoc/CHANGELOG, not the chart)

**Required code-side tags:**
- `[PrismOS-original]` JSDoc on `findKnee`, `optimizeNsga2Portfolio` wrapper
- `[verified]` JSDoc with primary citations (Deb 2002, Das 1999, Zitzler 1999, Cooper & Edgett 2001 Ch. 4) on algorithm cores and bucket-deviation objective
- `[verified]` Cooper Strategic-Buckets citation (Cooper & Edgett 2001, *Portfolio Management for New Products*, Ch. 4) on the bucket-deviation objective wrap

**Why bucket-deviation, not risk:** Strategic Buckets is one of the four pillars of Cooper's portfolio framework. The PrismOS dashboard already ships `calculatePortfolioBalance` and a Pipeline Balance KPI card with full Cooper citation. The trade-off — "highest-ECV portfolio almost always over-weights the bucket with the most mature projects" — is the conversation Cooper has been having with portfolio managers for 25 years; PrismOS is *plotting the curve he has described verbally*. That's the cleanest possible "extends-where-Cooper-is-silent" pitch.

---

## Verification gates (must close before code lands)

Mirrors Tier 1's G1-G4 pattern. **G3 dropped** (NPVI deferred). **G1 trimmed** to ZDT1 only. All gates run in parallel; T2-A may start concurrent with G1.

| Gate | Subject | Model | Output | Effort |
|------|---------|-------|--------|--------|
| **G1** | NSGA-II reference solve in pymoo | Sonnet | Python script + `lib/__tests__/fixtures/pymoo-reference/zdt1-seed-{0..4}.json` (5-seed reference data — bumped from 3, per test-strategy review). JSON header includes `pymoo_version`, `generated_at`, `params` | 30 min |
| **G2** | Bundle-budget **measurement** (not gate) | Haiku | `docs/architecture/dependency-audit.md` measurement entry. Target ≤15 KB; if exceeded, fallback decision: ship as-is + add Web Worker in v0.4.1 | 30 min |
| **G4** | Dependency-audit ledger update | Haiku | Append rejected libs (`nsga2`, `nsga-ii`, `@oraclaw/evolve`, `parcoord-es`, `@nivo/parallel-coordinates`, `react-parallel-coordinates`) with reasons. **No new runtime deps in Tier 2 v0.4.0.** `seedrandom` allowed only as devDependency (Mulberry32 is shorter and inlined as test helper) | 20 min |

---

## Constraint-repair strategy + operator order (LOCKED)

NSGA-II 0/1 chromosomes can produce infeasible portfolios under any of the Tier 1 constraint types. v0.4.0 strategy:

| Constraint type | Repair strategy | Rationale |
|-----------------|-----------------|-----------|
| **budget** | **Penalty in fitness** — `riskScore += k × max(0, totalCost − budget)`, `k = 10 × max(ECV)`. Selection pressure pushes infeasible offspring out | Standard EMO practice; preserves Pareto-front diversity |
| **mutex** | **Greedy-keep-highest-PI repair**, ties broken by `project.id` lex ascending | Honors Tier 1 semantics; deterministic |
| **prerequisite** | **Cascade-deselect** — if `dependent` selected without `requires`, deselect `dependent` | Preserves chromosome validity post-mutation |
| **strategicBucket** | **Encoded as the bucket-deviation OBJECTIVE in v0.4.0**, not a hard constraint | Avoids double-encoding (objective vs. constraint) |
| **gateStageCap** | **Penalty in fitness** — same shape as budget | Soft cap consistent with budget |

**Operator order LOCKED (every generation):**

```
1. binaryTournament(population)          # selection (rank-then-crowding)
2. uniformCrossover(parents, rng)        # binary crossover
3. bitFlipMutation(offspring, rng, pm)   # binary mutation
4. repair(offspring)                     # mutex → prereq (in that order)
5. evaluate(offspring)                   # objectives + budget/gateStageCap penalty
6. environmentalSelect(parents ++ offspring)  # (μ+λ) elitist
```

`repair` runs ONCE after mutation, BEFORE evaluation. Bucket-deviation/budget/gateStageCap are **objective penalties**, not repair targets. Document this in `lib/optimizer-nsga2.ts` JSDoc.

---

## Determinism invariants (LOCKED)

For "same seed → same Pareto front" across machines, Node versions, and CI:

1. **`rng` is injected**, not module-imported. `nsga2(config: { ..., rng: () => number = Math.random })`. Tests pass `mulberry32(seed)`; production omits → defaults to `Math.random`.
2. **All sorts use stable comparator with explicit tiebreaker** (project.id lex ascending). Never return zero from a comparator. (V8 TimSort is stable but Safari/older runtimes may differ; explicit tiebreaker forces determinism.)
3. **Eval before sort, always.** No parallel-eval optimization without re-locking the invariant.
4. **`randomGenome` and `mutate` iterate genome positions in fixed order** (`for i = 0; i < n; i++`).
5. **Repair tiebreakers are deterministic** — "greedy-keep-highest-PI" ties broken by id.
6. **Never iterate a `Set<object>` for stochastic decisions** — use sorted arrays.

Verified by T2-B determinism test: same `mulberry32(42)` seed → identical `frontier.map(p => p.selectedProjectIds.sort().join(','))` across two consecutive runs.

---

## Tier 2 step table (v3 — MVP)

### Phase 1 — Algorithm cores (after gates close; T2-A may start concurrent with G1; T2-DEMO starts here)

| # | Step | Files | Model | Why this tier | Effort |
|---|------|-------|-------|---------------|--------|
| **T2-A** | Hand-roll NSGA-II core: fast-non-dominated-sort, crowding-distance (∞ at boundaries with `fmax===fmin` guard), binary-tournament select-by-rank-then-crowding, **generic `crossover`/`mutate` callbacks** (NOT SBX/polymut — those are real-coded), elitist (μ+λ) survival. **`rng: () => number` parameter throughout.** Determinism invariants in JSDoc subsection. | `lib/optimizer-nsga2.ts` (new) | **Opus** | Domination-count off-by-one + crowding-distance ∞-boundary traps + the `fmax===fmin` NaN edge are textbook bugs. Pymoo oracle catches statistical drift but not all structural bugs | 150 min |
| **T2-B** | NSGA-II tests: per-seed equality vs pymoo on ZDT1 (5 seeds from G1); ≤5% HV gap; ≤10% IGD gap; **frontier-cardinality assertion** (`expect(ours.length).toBeGreaterThanOrEqual(pymoo.length * 0.85)`); **set-coverage** (every pymoo point has TS point within ε); **no-self-domination property test**; **crowding-distance ∞-position direct unit test** on 5-point synthetic 2D front; **repair-operator unit tests** (mutex-keep-highest-PI, prereq-cascade); **determinism test** with `mulberry32(42)` × 2 runs; **Math.random canary test in separate file** + `afterEach(vi.restoreAllMocks)` in setup. **Actionable failure messages** wrapping HV/IGD assertions | `lib/__tests__/optimizer-nsga2.test.ts`, `lib/__tests__/test-helpers/mulberry32.ts` (new), `lib/__tests__/fixtures/pymoo-reference/`, `lib/__tests__/math-random-canary.test.ts` (new) | Sonnet | 5 P0 test additions from round-2 review; oracle in hand | 105 min |
| **T2-C** | 2D hypervolume (sweep ~15 LOC) + IGD (~15 LOC). Reference point per Ishibuchi 2018: `r = nadir × 1.1` on normalized objectives. **Pre-dedupe front; throw on points outside reference.** **No M-D HSO** (deferred to v0.4.1) | `lib/optimizer-quality-indicators.ts` (new) | Sonnet | Locked algorithm + locked reference-point rule + analytical fixture in T2-D = oracle-bounded | 45 min |
| **T2-D** | Quality-indicator unit tests: closed-form HV on 3-point 2D fronts; IGD on ZDT1 against `f₂ = 1 − √f₁`; **HV-monotonicity property test** (HV(frontier) ≥ HV(any subset)); **IGD-self-zero property test** | `lib/__tests__/optimizer-quality-indicators.test.ts` | Haiku | Pre-derived analytical fixtures + property tests | 45 min |
| **T2-E** | 2D knee-point detector: perpendicular distance from extremes chord (Das 1999), normalized to [0,1]. **Concavity-detection branch — returns `null` for concave/near-linear fronts.** 2D fast-path only | `lib/optimizer-knee-point.ts` (new) | Sonnet | Bumped 15 min for concavity branch — prevents "confident knee on smooth concave curve" Cooper-positioning damage | 45 min |
| **T2-F** | Knee-point tests: convex (ZDT1) → returns elbow; concave → returns `null`; near-linear → returns `null`; **knee-on-frontier property test**; normalize-before-distance regression test | `lib/__tests__/optimizer-knee-point.test.ts` | Haiku | Pure data-shape + property tests | 30 min |
| **T2-DEMO** | `docs/demo/cooper-narrative.md` — 3-pane Cooper-extending sequence: (1) Cooper teaches greedy-by-PI ranking + Strategic Buckets pillar, (2) MILP adds constraint expressiveness + optimality gap, (3) NSGA-II plots the bucket-vs-ECV trade-off curve Cooper has described verbally. Includes locked demo fixture (`lib/__tests__/fixtures/cooper-demo-portfolio.ts`) with greedy-near-but-not-on-knee positioning + auto-generated narrative sentence template | `docs/demo/cooper-narrative.md`, `lib/__tests__/fixtures/cooper-demo-portfolio.ts`, `lib/__tests__/fixtures/cooper-demo-portfolio.snapshot.json` | **Opus** (30min) + **Sonnet** (90min) | The artifact-the-feature-exists-to-produce. Opus opens the framing; Sonnet executes the narrative. Snapshot test guards the LinkedIn-screenshot output | 120 min |

### Phase 2 — Portfolio objective wrap (after Phase 1 green)

| # | Step | Files | Model | Why | Effort |
|---|------|-------|-------|-----|--------|
| **T2-G** | `portfolioBucketDeviation(projects, buckets)` — pure adapter exposing `calculatePortfolioBalance().totalDeviationPoints`. Tagged `[verified]` Cooper & Edgett 2001 Ch. 4 + `[PrismOS-original]` for the L1 norm choice (Cooper qualitative; PrismOS quantifies) | `lib/portfolio-objectives.ts` (new) | Haiku | Trivial wrapper; no novel design | 15 min |
| **T2-J** | Unit tests for `portfolioBucketDeviation` — happy path with active buckets, no-buckets fallback (returns 0), all-in-one-bucket extreme, mixed | `lib/__tests__/portfolio-objectives.test.ts` | Haiku | Coverage closure on 1 pure function | 30 min |
| **T2-K0** | Extend `lib/optimizer-types.ts`: add `ParetoPointSchema`, `ParetoResultSchema` (5-state union: `optimal`/`no-projects`/`no-converge`/`degenerate`/`infeasible`), `ParetoDiagnosticsSchema` (HV, IGD, generations, runtimeMs, seed, normalizationBasis, kneeIsNull). Extend `ScenarioAlgorithmSchema` enum to add `'nsga2'`. All `version: 1`. **Export `fundableProjects`** from `lib/optimizer-milp.ts` for cross-algorithm reuse (V3-7) | `lib/optimizer-types.ts`, `lib/optimizer-milp.ts` (modify) | Sonnet | Architect must-fix MF-1 + cross-algorithm sanity (V3-7) | 25 min |
| **T2-K** | `lib/optimizer-nsga2-portfolio.ts` — wraps `optimizer-nsga2` for the **2-objective** problem [maxECV, minBucketDeviation]. Encodes selection as binary vector. Reuses `fundableProjects` from `optimizer-milp.ts`. Implements constraint-repair per the table above. Returns `ParetoResult` from `optimizer-types.ts`. **Does NOT compute greedy/MILP reference dots** — those move to T2-M (V3-5) | New file | **Opus** | Sign-and-normalization on 2-obj is bounded but constraint-repair correctness on mutex/prereq is novel-design with no PrismOS precedent | 60 min |
| **T2-L** | Portfolio-NSGA tests: empty/degenerate, MILP-on-frontier sanity check (using shared `fundableProjects`), greedy-on-frontier reference, no-self-domination, mutex-honored, prereq-honored, **better-project-property test** (adding strictly-dominant project never shrinks frontier), **runtime-perf test** (100 projects × 50 generations < 1000ms CI / 500ms local) | `lib/__tests__/optimizer-nsga2-portfolio.test.ts`, extend `lib/__tests__/fixtures/optimizer-projects.ts` (every fixture project has explicit `monteCarlo` or explicit `probabilityCommercialSuccess`) | Sonnet | 2 P1 test additions; perf budget catches future regressions | 90 min |

### Phase 3 — UI surface (after Phase 2 green)

| # | Step | Files | Model | Why | Effort |
|---|------|-------|-------|-----|--------|
| **T2-M** | `ParetoFrontierView.tsx` — Recharts `<ScatterChart>` with `<Scatter line lineType="joint">` (frontier sorted by X explicitly), `<ReferenceDot>` + custom star shape for knee (color+icon a11y), gray dominated points, **`done` state renders "no knee detected" message instead of star when `kneeIsNull===true`** (V3-6), **labeled reference dots for greedy + MILP computed in T2-M** via `await import('@/lib/optimizer-milp')` mirroring Tier 1 — distinct shapes (square / diamond) + "Hide baselines" toggle, click → portfolio-detail panel. **5-state cascade** (idle/loading/error/no-projects/done) with `done.diagnostics.warning` substate. Required knee-point disclaimer chip with V3-10 wording. **Single dynamic-import boundary** via `await import('@/lib/optimizer-nsga2-portfolio')` + scheduler yield. **localStorage usage counter** (~10 LOC, V3-12) | `components/scenarios/ParetoFrontierView.tsx` (new) | Sonnet | All specs + visual + cascade + disclaimer locked in this doc; Sonnet authoring against locked spec + Tier 1 precedent | 90 min |
| **T2-O** | Component tests: **all 5 cascade states + `done.warning` substate** (V3-13) as separate `it()` blocks; run-button gating; knee-disclaimer presence (text-based assertion `getByRole('note', { name: /steepest trade-off/i })`); **knee-null-message** when `kneeIsNull===true`; greedy/MILP reference dots present **with numeric coordinate assertions** (V3-9); reference-dot toggle works; usage counter increments; vitest-axe (color+icon, keyboard nav across points, knee accessible name contains disclaimer). **`<ResponsiveContainer>` jsdom mock note** alongside Radix-Select trap (V3-15) | `components/scenarios/__tests__/ParetoFrontierView.test.tsx`, `vitest.setup.ts` (modify if Recharts mock needed) | Sonnet | 6 cascade states × ~3 assertions each + a11y + numeric coordinate checks | 75 min |
| **T2-P** | Wire `ParetoFrontierView` into `ScenarioPageContent.tsx` directly under `<OptimizerCompareCard>`. Dynamic-import boundary identical to Tier 1 | `components/scenarios/ScenarioPageContent.tsx` (modify) | Haiku | Trivial integration | 15 min |

### Phase 4 — Closeout

| # | Step | Files | Model | Why | Effort |
|---|------|-------|-------|-----|--------|
| **T2-Q** | Append [0.4.0] entry to `CHANGELOG.md`; bump version in `package.json`, `components/settings/settings-constants.ts`, `components/shared/Sidebar.tsx`; update SettingsTabs version test. Update `docs/ROADMAP.md` Phase 5 note. Append work_journal_v2.md entry. Reference the GAC Q2 anchor event for v0.4.1 (V3-12) | 6 files (modify) | Haiku | Mechanical doc work | 30 min |
| **T2-R** | Full test suite + production build + commit chain (`feat: NSGA-II 2-objective Pareto Tier 2 MVP (ECV vs Bucket-Deviation)`; `chore: release v0.4.0`) | n/a | Haiku | Verify-and-ship | 20 min |

---

## Total

| Phase | Steps | Critical-path effort | Notes |
|-------|-------|----------------------|-------|
| Gates | G1, G2, G4 | 30 min (parallel) | T2-A may start concurrent |
| Phase 1 | T2-A→F + T2-DEMO | T2-A + T2-B = 255min critical (T2-C/D, T2-E/F bundled in parallel; T2-DEMO parallel with Phase 1 critical path) | |
| Phase 2 | T2-G, T2-J, T2-K0, T2-K, T2-L | T2-G + T2-K0 + T2-K + T2-L = 190min critical (T2-J runs parallel) | |
| Phase 3 | T2-M, T2-O, T2-P | 180 min serial | |
| Phase 4 | T2-Q, T2-R | 50 min serial | |

**Wall-clock with parallelism: ~9-9.5h** (one focused day, not comfortable).
**Wall-clock if fully serial: ~14h** (~1.5-2 days).

This is **+2.5h vs v2** — round 2 added P0 test infrastructure, doubled the demo budget, and added concavity-detection + repair-operator unit tests. The Tier 1 17-test discipline is load-bearing for the PrismOS narrative; this is the right place to spend the time.

---

## Dependency graph (v3 parallelism)

```
                   ┌── G1 (pymoo, 30min) ─────┐
START ────────────►├── G2 (bundle, 30min) ────┤── (gates close, 30min wall)
                   └── G4 (dep audit, 20min) ─┘
        │
        │ (T2-A may start concurrent with G1; T2-DEMO Opus opens then runs parallel through Phase 1)
        ▼
PHASE 1 (parallel-bundled within):
   ┌─── T2-A (NSGA-II core, OPUS, 150min) ── T2-B (tests, SONNET, 105min) ─┐
   ├─── T2-C (HV+IGD, SONNET, 45min) ─────── T2-D (tests, HAIKU, 45min) ───┤
   ├─── T2-E (knee, SONNET, 45min) ────────── T2-F (tests, HAIKU, 30min) ──┤
   └─── T2-DEMO (OPUS 30min + SONNET 90min) ──────────────────────────────┘
   Critical path = T2-A + T2-B = 255min
        │
        ▼
PHASE 2:
   ┌─── T2-G (bucket, HAIKU, 15min) ─── T2-J (tests, HAIKU, 30min) ─┐
   └─── T2-K0 (types+export, SONNET, 25min) ─ T2-K (wrap, OPUS, 60min) ── T2-L (tests, SONNET, 90min)
   Critical path = T2-K0 + T2-K + T2-L = 175min
        │
        ▼
PHASE 3:
   T2-M (Pareto view, SONNET, 90min) ── T2-O (tests, SONNET, 75min) ── T2-P (wire-in, HAIKU, 15min)
   Critical path = 180min
        │
        ▼
PHASE 4:
   T2-Q (release docs, HAIKU, 30min) ── T2-R (verify+ship, HAIKU, 20min)
```

**Critical path:** Gates → T2-A → T2-B → T2-K0 → T2-K → T2-L → T2-M → T2-O → T2-P → T2-Q → T2-R ≈ **9h**.

---

## Model-tier summary (v3)

| Tier | Steps | Total min | Cost rationale |
|------|-------|-----------|----------------|
| **Opus** | T2-A, T2-K, T2-DEMO (Opus portion) | 240 | NSGA-II domination/crowding traps + 2-obj wrap with novel constraint-repair design + Cooper-narrative framing |
| **Sonnet** | T2-B, T2-C, T2-E, T2-K0, T2-L, T2-M, T2-O, T2-DEMO (Sonnet portion), G1 | 605 | Test-shape work, locked-spec UI authoring, locked-algorithm impl with oracle, types extension, demo execution |
| **Haiku** | T2-D, T2-F, T2-G, T2-J, T2-P, T2-Q, T2-R, G2, G4 | 220 | Mechanical / verify-and-ship / pure-fixture tests / Cooper-already-cited adapter |

**Cost shift vs v2:** Opus 210 → 240 min (T2-DEMO Opus portion added). Sonnet 470 → 605 min (test infrastructure expansions). Haiku stable. The Opus portion stays small because the algorithmic-correctness work is concentrated in T2-A and T2-K; everything else is test-shape or locked-spec authoring.

---

## Out of scope (explicit — v0.4.0 only)

Cut from v0.4.0, deferred to v0.4.1+:

- **Risk objective** (`portfolioRiskScore`) — defers along with NPVI; needs reframing to avoid double-counting probability data already in ECV (V3-1 audience finding)
- **Projected NPVI objective + `calculateNpvi` `referenceDate` refactor** — requires its own G3 sign-off cycle
- **Parallel-coordinates SVG view** — toggle behind feature flag in v0.4.1
- **M-D HSO hypervolume recursion** — only if 3+-objective case ever ships
- **30-seed Wilcoxon validation harness** — 5-seed per-seed-equality on ZDT1 sufficient
- **DTLZ2 reference fixtures** — ZDT1 only for v0.4.0
- **Real-coded NSGA-II operators** (SBX, polymut) — binary uniform-crossover + bit-flip-mutation are sufficient for portfolio selection (V3-3)
- **Saving Pareto runs as scenarios** — needs UX design (which point becomes "the saved scenario"?)
- **Server-side `/api/dal/optimize` route** — Tier 1 stub already reserves the path
- **Web Worker for NSGA-II** — only if G2 measurement shows main-thread block > 200ms

Cut indefinitely:

- **Tier 3 stochastic SAA + CVaR** — separate cycle
- **NSGA-III for 5+ objectives** — no current need
- **Auto-apply Pareto recommendations** — informational only
- **Real-time interactive frontier** (slider drag → live update)

**v0.4.0.1 patch commitment** (V3-12 audience recommendation): one item from the deferred list ships within ~1 week of v0.4.0 to combat "trust me, the rest is coming" deferral debt. Natural pick: Risk objective (reframed, with Cooper-axis defense built into the JSDoc rather than the UI chip).

---

## Risk register (v3)

| Risk | Mitigation |
|------|------------|
| NSGA-II off-by-one in fast-non-dominated-sort | T2-A Opus-tier; T2-B per-seed equality + frontier-cardinality + set-coverage vs pymoo on ZDT1 |
| Crowding-distance ∞-assignment trap at front boundaries | T2-A correctness comment + `fmax===fmin` guard; T2-B direct unit test on 5-point synthetic front |
| `vi.spyOn(Math, 'random')` flakes on 12k+ calls/run | V3-2: inject `rng` parameter; mulberry32 test helper; canary test in separate file |
| Hypervolume reference-point selection wrong | T2-C uses Ishibuchi 2018 `r = 1.1×nadir`; T2-D analytical-3-point + monotonicity property test |
| **Knee-point on concave fronts produces meaningless star → Cooper-positioning damage** | **V3-6: T2-E concavity branch returns `null`; T2-M renders "no knee detected" instead of star; T2-F regression test on concave fixture** |
| **Knee-point misread as "Cooper recommends this portfolio"** | T2-M disclaimer with V3-10 wording; vitest-axe + text-based assertion in T2-O |
| **"Wrong-but-plausible" Pareto frontier** (no user baseline expectation) | T2-B no-self-domination + frontier-cardinality + set-coverage; T2-K production sanity invariant; **T2-DEMO snapshot-test guards the demo-fixture output as a regression guard** |
| **Greedy lands ABOVE Pareto frontier** (sign error or fundable-filter mismatch) | V3-7: shared `fundableProjects` from `optimizer-milp.ts`; T2-L cross-algorithm dominance assertion |
| **YALPS pulled into NSGA-II chunk** via T2-K embedding reference dots | V3-5: reference-dot computation in T2-M (UI), not T2-K (wrapper) |
| **Audience reads ECV-vs-Risk as double-counting** Ps/Pt/Pc inside ECV | V3-1: swapped to ECV-vs-Bucket-Deviation; Cooper-aligned trade-off Cooper has verbally described for 25 years |
| **2-week feedback window catches zero gate reviews** | V3-12: anchor v0.4.1 to GAC Q2 portfolio review event; localStorage usage counter as secondary signal |
| **30-min demo-narrative budget vs feature whose stated goal is demo** | V3-11: bumped to 90min Sonnet + 30min Opus; T2-DEMO starts in parallel with Phase 1 so example fixtures serve the narrative |
| **Operator order swap (refactor) silently changes results** | V3-4: locked in T2-A JSDoc + repair-operator unit test in T2-B |
| Constraint-repair strategy ambiguous | LOCKED in this doc + T2-K JSDoc |
| Pareto frontier UX incomprehensible to first-time users | T2-DEMO 3-pane Cooper-narrative; auto-generated narrative sentence on the card; greedy/MILP labeled reference dots |
| Bundle weight bloat | G2 measures up-front (target ≤15 KB); fallback decision documented |
| Recharts `<Scatter line lineType="joint">` misbehaves | T2-M sorts frontier by X explicitly; T2-O numeric-coordinate snapshot test (NOT SVG snapshot — Recharts SVG is jsdom-fragile) |
| Recharts `<ResponsiveContainer>` returns 0×0 in jsdom | V3-15: setup-file mock noted alongside Radix-Select trap precedent |
| Pymoo cross-validation install fails on contributor's machine | G1 ships pymoo reference outputs as committed JSON fixtures with version header; contributors don't need pymoo to run TS tests |
| Pymoo fixture goes stale when pymoo defaults change | V3-14: JSON header includes `pymoo_version`; failure messages name expected pymoo version |
| `glpk.js` GPL trap re-tripped | G4 ledger refresh; CLAUDE.md `## Dependency policy` already in place |
| User wants 4 objectives later → 2-obj decision blocks the path | `optimizer-nsga2-portfolio.ts` returns N-objective shape; only the wrapper hardcodes 2; v0.4.1 extends the wrapper |
| Greedy/MILP reference dots clutter the scatter | T2-M renders distinct shapes (square/diamond) + "Hide baselines" toggle |
| **Demo screenshot becomes wrong after future regression** | V3-11: T2-DEMO fixture lives in `lib/__tests__/fixtures/cooper-demo-portfolio.ts` with snapshot test; demo asset is load-bearing in CI |

---

## Provenance

This plan was produced by:

1. **4 parallel research subagents** (Phase A) — JS NSGA-II ecosystem audit (caught: no viable library), risk-objective formalization (caught: NPVI P0), knee-point + hypervolume + IGD method verification, Recharts Pareto-viz patterns. All citations tagged `[verified DOI/URL]` / `[unverified]` / `[PrismOS-original]` / `[engineering judgment]`.
2. **Plan v1 draft** — full 4-objective + parcoords + Wilcoxon + Mulberry32 ambition.
3. **3 parallel critique subagents — round 1** (architect / scope-risk / cost-tier). Triple consensus: over-scoped + over-Opus'd. Produced 16 changes (C1-C16).
4. **Plan v2 draft** — 2-objective MVP (ECV + Risk) with round-1 fixes.
5. **3 parallel critique subagents — round 2** (implementation-feasibility / test-strategy / Cooper-demo audience). Surfaced 16 issues that survived round 1, including the audience-killing ECV-vs-Risk double-counting concern.
6. **Plan v3 revision** — incorporated 16 changes (V3-1 through V3-16), with the ECV→Bucket-Deviation swap as the single most consequential.

The Tier 1 cycle's `npm view` verification gates caught 2 hallucinated package names from research agents in real time. Same gates apply here (G4 dependency-audit ledger).

---

## Decision summary for execution

**Ship v0.4.0 as 2-objective MVP — ECV vs Bucket-Deviation** — with scatter+knee+greedy+MILP reference dots, locked Cooper-narrative demo asset, and snapshot-tested demo fixture. **Anchor v0.4.1 to the GAC Q2 portfolio review event**, not a calendar window. Ship the Risk objective as v0.4.0.1 patch within ~1 week to combat deferral debt.

**Critical path: ~9h** (one focused day, not comfortable). **Opus budget: 4h** on (a) NSGA-II core, (b) wrap-with-novel-constraint-repair, (c) Cooper-narrative framing. Everything else is Sonnet against locked specs / oracle tests / Tier 1 precedent files / Cooper-already-cited adapters.

**The single most important framing:** v0.4.0 is plotting the bucket-vs-ECV trade-off curve Cooper has described verbally for 25 years. That's the story; everything else is engineering to support it.
