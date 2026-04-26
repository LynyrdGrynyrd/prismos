# Portfolio Optimization — Tier 2 (NSGA-II Pareto frontier)

**Status:** Plan **v4** — locked after THREE rounds of agent critique
**Date:** 2026-04-26
**Predecessor:** [Tier 1 design](./2026-04-26-portfolio-optimization-design.md) (shipped as v0.3.0)
**Research base:** [Report 21 § Multi-Objective](../research/21-portfolio-optimization-algorithms.md) + 4 Phase-A research subagents

**Active scope:** Tier 2 **MVP** — 2-objective Pareto frontier (**ECV + Bucket-Deviation**) + Recharts scatter + knee.
**Deferred to v0.4.0.1 patch (~1 week post-ship):** Risk objective.
**Deferred to v0.4.1 (anchored to GAC Q2 portfolio review):** parcoords SVG, projected NPVI + financial-calculator refactor, M-D HSO, 30-seed Wilcoxon, DTLZ2 fixtures, real-coded operators, saved-Pareto-as-scenarios.
**Tier 3** (stochastic SAA + CVaR) deferred indefinitely.

---

## What changed from Plan v3 (round-3 critique)

A third critique team (adversarial / future-self / cross-cutting) surfaced 20 issues. Triple convergence on: **~70% of v3's rigor lives only in the design doc and won't survive 6 months of refactors** — the highest-leverage v4 intervention is extracting design-doc lock-ins into in-code, in-CLAUDE.md, in-CI artifacts.

| # | Change | Source | Effect |
|---|--------|--------|--------|
| **V4-1** | **NEW: `## Optimization framework` section in CLAUDE.md** locking the Cooper-extending three-algorithm stack, provenance-tag convention, forbidden phrasings, locked operator order, determinism rules, and `lib/` file-organization rules. Paste-ready text in this doc § "CLAUDE.md additions" | future-self (single highest-leverage intervention) | Every fresh agent reads CLAUDE.md on session start; design-doc-only locks become session-loaded invariants |
| **V4-2** | **NEW: 3 CI grep checks** — (a) `ci/no-math-random-in-optimizer.sh` (forbids module-level Math.random in optimizer-nsga2*.ts), (b) `ci/no-cooper-misframings.sh` (greps `components/scenarios/**` and `app/**` for forbidden phrasings), (c) `ci/check-bundle-budget.sh` (asserts NSGA-II chunk ≤15KB). Same shape as existing pre-push report-09 check | adversarial C2/C3/M4 | Enforces design-doc lock-ins at PR time; defends against well-meaning refactors |
| **V4-3** | **Demo fixture integrity guards** — separate `cooper-demo-portfolio.invariants.test.ts` asserting greedy-knee distance bounds, frontier cardinality bounds, greedy-not-dominated-by-frontier; mandatory provenance comment header (`// Synthetic data — NOT real GAC, NeoGraf, Aropha, or any client portfolio`); top-of-file `// DO NOT regenerate snapshot without re-reading docs/demo/cooper-narrative.md` warning | adversarial C1, cross-cutting P1-7 | Snapshot-only protection insufficient; structural invariants needed |
| **V4-4** | **Load-bearing JSDoc comments at every design-doc-only lock**: `kneeIsNull===true is INTENTIONAL on concave fronts — see V3-6` in `findKnee` and `ParetoFrontierView`; `Reference dots computed in ParetoFrontierView, NOT here — prevents YALPS bundle bloat — see V3-5` in `optimizer-nsga2-portfolio.ts`; `LOCKED ORDER — reordering will silently degrade Pareto quality — see V3-4` at the generation loop; `// generic callback — wrapper supplies binary uniform; SBX/polymut deferred (real-coded only)` at the operator parameters; `Recharts <Scatter line> requires pre-sorted X` near the sort call; `LAST-VERIFIED: 2026-04-26. 17 projects = locked demo asset` at the fixture head | future-self | Inline survives refactor; design doc doesn't |
| **V4-5** | **NEW: `docs/plans/v0.4.x-deferred.md` tracking artifact** — append-only ledger of 8 deferred items with `STATUS: deferred / shipped / abandoned / rolled-into-vX.Y` columns. Updated by every release. CHANGELOG `[Unreleased]` section pre-populated with v0.4.0.1 Risk-objective commitment | future-self, adversarial H6 | Combats vapor: Tier 1's "Tier 2 deferred" sketch already drifted before this plan was written |
| **V4-6** | **NEW: `docs/plans/index.md`** — one-table-per-section layout (Active / Shipped / Archived). Adds `STATUS:` line atop every plan doc. CHANGELOG entries link plan paths | future-self | `docs/plans/` is already 28 files deep with no index; Tier 1 vs Tier 2 plans look identical to fresh agent |
| **V4-7** | **Dark-mode color matrix** for T2-M (10-row table with named tokens, light + dark hex, WCAG ratios). Vitest-axe runs TWICE (light + dark) | cross-cutting P0-1 | Recharts doesn't auto-switch with next-themes; named tokens + dual-mode test mandatory |
| **V4-8** | **a11y triple**: (a) `prefers-reduced-motion` mocked test asserts no animate-* classes applied; (b) keyboard nav across Pareto points via `<button>` in `<foreignObject>` OR parallel hidden `<ul role="listbox">` (decision documented); (c) mobile responsive — Sheet on `< sm` for detail panel, `flex flex-wrap` controls, sub-360px out of scope | cross-cutting P0-2/P0-3/P0-4 | vitest-axe doesn't catch any of these; explicit specs needed |
| **V4-9** | **Production observability**: (a) `track('nsga2_complete', { runtimeMs, n, generations, frontierSize, kneeIsNull })` via `@vercel/analytics` (numeric-only payload, NO project IDs/names); (b) sanity invariant `console.error` + analytics track + degrade to `cascade=error` (don't crash); (c) AbortSignal parameter to `optimizeNsga2Portfolio` for unmount-during-run; (d) inter-generation scheduler yield every 10 generations | cross-cutting P1-5/P1-6/P2-11 | Currently silent; if cascade fires John has no signal |
| **V4-10** | **localStorage schema lock** — `{ runs: number, lastRunAt: ISO, lastFrontierSize: number, lastRuntimeMs: number }`; T2-O assertion: localStorage value contains zero substring matches of any project name. Also: append-only `Date.now()`-keyed entries instead of read-modify-write counter (multi-tab race protection) | adversarial H3, cross-cutting P1-7 | Privacy + multi-tab consistency |
| **V4-11** | **v0.3.0 → v0.4.0 schema-migration test** — fixture `lib/__tests__/fixtures/scenarios-v0.3.0.json` containing 2-3 hand-rolled saved scenarios (greedy + milp + milp-scenario-mean); `safeParse` succeeds for all after v0.4.0 schema change | cross-cutting P1-9 | Zod `version: 1` is in place but untested for migration |
| **V4-12** | **First-run UX + i18n forward-compat**: (a) `<Info>` icon adjacent to T2-M title with Cooper-positioning Tooltip; (b) all Pareto-frontier user-facing copy colocated in `components/scenarios/pareto-strings.ts` exporting `PARETO_COPY` constants (no i18n lib — just colocation; ~15 min cost) | cross-cutting P1-8/P2-12 | Tier 1 missed first-run callout; future i18n migration deferred but not blocked |
| **V4-13** | **3 explicit "Out of scope" lines** added: sub-360px viewport, server-side telemetry of project content, i18n localized copy | cross-cutting | Removes silent assumed-in-scope |
| **V4-14** | **Knee-disclaimer text single-sourced** — `KNEE_DISCLAIMER_COPY` constant exported from `pareto-strings.ts`; component AND test import same constant. Test exact-string equality, not regex substring | adversarial H2 | Regex on substring lets rendered text drift from V3-10 wording while passing |
| **V4-15** | **Pymoo fixture reproducibility lockdown**: `regenerate-fixtures.sh` script using `python:3.11-slim` Docker image with pinned versions (pymoo, numpy, scipy); writes `fixture-hash.txt` next to each JSON; CI verifies hash matches before running comparison tests; any regeneration MUST update hash in same commit | adversarial H5 | Different scipy minor → different floats → silent oracle shift |
| **V4-16** | **Concurrent "Run" guard in T2-M**: button disabled while `runState.kind === 'loading'` (mirror Tier 1) + `latestRunIdRef` for stale-completion ignore. Documented in T2-M spec | adversarial H4 | Two NSGA-II in flight → state race → flickering frontiers |
| **V4-17** | **Operator-order test + kneeIsNull render-branch test** explicitly named: `'GENERATION ORDER LOCKED: crossover → mutation → repair → fitness-eval (see plan v3 V3-4)'` and `'kneeIsNull===true → no <ReferenceDot> AND "no knee detected" text'`. Test names themselves become rot guards | adversarial M2/M3 | JSDoc rots; test names visible in CI output |
| **V4-18** | **Performance test bumped to n=300** (3000ms CI budget); decision rule: if `dominatedPoints.length > 200`, render dominated as single `<Scatter>` with uniform fill (no per-cell). T2-K hard cap at 500 projects | cross-cutting P1-5, adversarial L5 | Real GAC portfolios can hit 300+; 530-point per-cell render is borderline |
| **V4-19** | **cooper-narrative.md discoverability**: linked from README ("Demo narrative: Cooper-extending optimizer trio"), CLAUDE.md "Shipped Features" section, and `docs/research/index.md`. Top-of-file `<!-- referenced by README.md, CLAUDE.md, docs/research/index.md -->` HTML comment | adversarial H1 | Cooper-DM cold reader will not find a `docs/demo/` artifact |
| **V4-20** | **mulberry32 self-test golden-value regression guard** — first 5 outputs of `mulberry32(42)` asserted against hardcoded floats. Comment: "Any change must update these AND regenerate pymoo fixtures" | adversarial M1 | 8-LOC inline impl gets "improved" silently |

**Cumulative effect:** the plan stops being a snapshot of decisions and starts being a *production blueprint that survives*. Most v4 changes are <30min each (CI scripts, JSDoc comments, constants). Critical-path impact: ~9h → **~10.5-11h**.

---

## Cooper positioning (LOCKED — round 2 reframe + V4-1 CLAUDE.md extraction)

**Required UI framing:**

> "Greedy-by-PI is Cooper's recommended single-objective method. MILP exposes the optimality gap. **NSGA-II surfaces the Cooper Strategic-Buckets trade-off curve — every portfolio along the frontier is a different answer to 'how much ECV are you willing to give up to stay on your bucket targets?'** Use it when the highest-ECV portfolio drifts too far from your strategic mix."

**Required knee-point disclaimer (every UI surface where the knee appears, single-sourced via V4-14):**

> "★ marks the steepest trade-off knee — past this point, ECV gains require disproportionate bucket drift. Visual aid, not a recommendation."

**Forbidden phrasings (also enforced by V4-2 CI grep):**
- ❌ "NSGA-II improves on MILP" (different problem class)
- ❌ "Optimal portfolio" without the multi-objective qualifier
- ❌ "The knee point is the recommended portfolio" (it's a geometric construct)
- ❌ "Cooper recommends NSGA-II / Pareto / knee selection" (he doesn't publish on any of these)
- ❌ "Not a Cooper-published recommendation" in user-facing copy

**Required code-side tags** (definition added to CLAUDE.md per V4-1):
- `[PrismOS-original]` JSDoc on `findKnee`, `optimizeNsga2Portfolio` wrapper, `portfolioBucketDeviation` (L1-norm choice)
- `[verified DOI/URL]` JSDoc with primary citations (Deb 2002, Das 1999, Zitzler 1999, Cooper & Edgett 2001 Ch. 4)

---

## CLAUDE.md additions (V4-1 — paste-ready)

T2-Q appends this section to `/home/john/prismos/CLAUDE.md` after `## Dependency policy`:

```markdown
## Optimization framework

PrismOS extends, never supersedes, Cooper. Three-algorithm stack:

| Algorithm | Role | File |
|-|-|-|
| Greedy-by-PI | Cooper-recommended default | `lib/scenario-engine.ts` |
| MILP (YALPS) | Optimality gap + multi-constraint expressiveness | `lib/optimizer-milp.ts` |
| NSGA-II | Bucket-vs-ECV trade-off curve (Pillar 2 of Cooper) | `lib/optimizer-nsga2.ts` + wrapper |

**Cross-algorithm types** live in `lib/optimizer-types.ts`. **Per-algorithm internal types** live in the algorithm file. Never split `optimizer-types.ts` by algorithm — the `ScenarioAlgorithm` discriminator binds them.

**Provenance tags (required JSDoc on every Cooper-related function):**
- `[verified DOI/URL]` — directly cites a published paper or book chapter
- `[PrismOS-original]` — our extension where Cooper is silent (e.g., NSGA-II application, knee detection, L1 norm choice for bucket deviation)
- `[engineering judgment]` — implementation choice with no published basis
- `[unverified]` — claim awaiting citation; must be resolved before release

**Determinism (NSGA-II):** `rng: () => number` is INJECTED, never module-imported. Production uses `Math.random` default; tests pass `mulberry32(seed)`. Stable sort comparators must include explicit tiebreaker (project.id lex ascending) — never return zero. CI grep check `ci/no-math-random-in-optimizer.sh` enforces.

**Forbidden UI/copy phrasings (enforced by `ci/no-cooper-misframings.sh`):**
- "NSGA-II improves on MILP" — different problem class
- "Optimal portfolio" without the multi-objective qualifier
- "The knee point is the recommended portfolio" — geometric construct
- "Cooper recommends NSGA-II / Pareto / knee selection" — he doesn't publish on these
- "Not a Cooper-published recommendation" in user-facing copy — keep in JSDoc/CHANGELOG

**Operator order (NSGA-II generation, LOCKED):** selection → crossover → mutation → repair → evaluate → environmental-select. See plan v4 V3-4 + named test in `optimizer-nsga2.test.ts`.

**Locality of behavior:** new portfolio objectives go in `lib/portfolio-objectives.ts`. One exported function per objective, grouped by Cooper pillar. If file >300 LOC, split by pillar (`portfolio-objectives-buckets.ts`, etc.).

**Bundle budget:** NSGA-II chunk ≤ 15KB minified (`ci/check-bundle-budget.sh`). Greedy + MILP reference dots are computed in the UI component (not the wrapper) to prevent YALPS being pulled into the NSGA-II chunk.
```

---

## CI check additions (V4-2)

Three pre-push grep scripts, ~10 LOC each:

**`ci/no-math-random-in-optimizer.sh`:**
```sh
#!/usr/bin/env bash
set -e
if grep -rn 'Math\.random' lib/optimizer-nsga2*.ts lib/portfolio-objectives*.ts 2>/dev/null; then
  echo "ERROR: Math.random found in optimizer module — must use injected rng. See CLAUDE.md § Optimization framework."
  exit 1
fi
```

**`ci/no-cooper-misframings.sh`:**
```sh
#!/usr/bin/env bash
set -e
PHRASES=(
  "NSGA-II improves on MILP"
  "the knee point is the recommended"
  "Cooper recommends NSGA-II"
  "Cooper recommends Pareto"
  "Cooper recommends knee"
  "Not a Cooper-published recommendation"
)
for p in "${PHRASES[@]}"; do
  if grep -rni -F "$p" components/scenarios/ app/ 2>/dev/null; then
    echo "ERROR: forbidden Cooper-misframing phrase found: '$p'"
    exit 1
  fi
done
```

**`ci/check-bundle-budget.sh`:**
```sh
#!/usr/bin/env bash
set -e
SIZE=$(stat -c%s .next/static/chunks/lib_optimizer-nsga2*.js 2>/dev/null | head -1 || echo 0)
LIMIT=15360  # 15 KB
if [ "$SIZE" -gt "$LIMIT" ]; then
  echo "ERROR: NSGA-II chunk size $SIZE exceeds budget $LIMIT bytes."
  exit 1
fi
```

All three wired into `package.json` `lint` script (or pre-push hook).

---

## Verification gates (must close before code lands)

| Gate | Subject | Model | Output | Effort |
|------|---------|-------|--------|--------|
| **G1** | NSGA-II reference solve in pymoo (Docker-pinned per V4-15) | Sonnet | Python script + `lib/__tests__/fixtures/pymoo-reference/zdt1-seed-{0..4}.json` (5-seed reference data) + `fixture-hash.txt` + `regenerate-fixtures.sh` | 45 min |
| **G2** | Bundle-budget **measurement** | Haiku | `docs/architecture/dependency-audit.md` measurement entry. Target ≤15 KB; if exceeded, ship as-is + Web Worker in v0.4.1 | 30 min |
| **G4** | Dependency-audit ledger update | Haiku | Append rejected libs (`nsga2`, `nsga-ii`, `@oraclaw/evolve`, `parcoord-es`, `@nivo/parallel-coordinates`, `react-parallel-coordinates`); confirm no new runtime deps | 20 min |

---

## Constraint-repair strategy + operator order (LOCKED)

| Constraint type | Repair strategy | Rationale |
|-----------------|-----------------|-----------|
| **budget** | Penalty in fitness — `riskScore += k × max(0, totalCost − budget)`, `k = 10 × max(ECV)` | Standard EMO; preserves Pareto diversity |
| **mutex** | Greedy-keep-highest-PI repair, ties broken by `project.id` lex ascending | Honors Tier 1 semantics; deterministic |
| **prerequisite** | Cascade-deselect — if `dependent` selected without `requires`, deselect `dependent` | Preserves chromosome validity |
| **strategicBucket** | Encoded as bucket-deviation OBJECTIVE in v0.4.0 | Avoids double-encoding |
| **gateStageCap** | Penalty in fitness — same shape as budget | Soft cap |

**Operator order LOCKED:**
```
1. binaryTournament(population, rng)      # selection (rank-then-crowding)
2. uniformCrossover(parents, rng)         # binary crossover
3. bitFlipMutation(offspring, rng, pm)    # binary mutation
4. repair(offspring)                      # mutex → prereq
5. evaluate(offspring)                    # objectives + budget/gateStageCap penalty
6. environmentalSelect(parents ++ offspring)
```

`repair` runs ONCE after mutation, BEFORE evaluation. Documented in V4-4 load-bearing JSDoc + V4-17 named test.

---

## Determinism invariants (LOCKED — V4-1 extracts to CLAUDE.md)

1. **`rng` is injected**, never module-imported. CI grep enforces.
2. **All sorts use stable comparator with explicit tiebreaker** (project.id lex ascending). Never return zero.
3. **Eval before sort, always.**
4. **`randomGenome` and `mutate` iterate genome positions in fixed order** (`for i = 0; i < n; i++`).
5. **Repair tiebreakers deterministic** — "greedy-keep-highest-PI" ties broken by id.
6. **Never iterate a `Set<object>` for stochastic decisions**.

T2-B determinism test: same `mulberry32(42)` seed → identical `frontier.map(p => p.selectedProjectIds.sort().join(','))` across two consecutive runs.

---

## Tier 2 step table (v4 — MVP with cross-cutting concerns)

### Phase 1 — Algorithm cores

| # | Step | Files | Model | Effort |
|---|------|-------|-------|--------|
| **T2-A** | Hand-roll NSGA-II core: fast-non-dominated-sort, crowding-distance (∞ at boundaries with `fmax===fmin` guard), binary-tournament select, generic `crossover`/`mutate` callbacks, elitist (μ+λ) survival, INJECTED `rng` parameter, INTER-GENERATION yield every 10 gens (V4-9), AbortSignal support (V4-9). V4-4 load-bearing JSDoc at every locked invariant. Determinism invariants in JSDoc subsection | `lib/optimizer-nsga2.ts` (new) | **Opus** | 165 min |
| **T2-B** | NSGA-II tests: per-seed equality vs pymoo on ZDT1 (5 seeds); ≤5% HV gap; ≤10% IGD gap; frontier-cardinality assertion; set-coverage; no-self-domination property; **operator-order named test** (V4-17); crowding-distance ∞-position direct unit; **mulberry32 golden-value self-test** (V4-20); **repair-operator unit tests**; determinism test; **Math.random canary in separate file**. Actionable failure messages. AbortSignal cancellation test | `lib/__tests__/optimizer-nsga2.test.ts`, `lib/__tests__/test-helpers/mulberry32.ts` (new), `lib/__tests__/fixtures/pymoo-reference/`, `lib/__tests__/math-random-canary.test.ts` (new) | Sonnet | 120 min |
| **T2-C** | 2D hypervolume (sweep) + IGD. `r = nadir × 1.1` on normalized objectives. Pre-dedupe front; throw on points outside reference | `lib/optimizer-quality-indicators.ts` (new) | Sonnet | 45 min |
| **T2-D** | Quality-indicator unit tests: closed-form HV on 3-point 2D + IGD on `f₂ = 1 − √f₁`; HV-monotonicity property; IGD-self-zero property | `lib/__tests__/optimizer-quality-indicators.test.ts` | Haiku | 45 min |
| **T2-E** | 2D knee-point detector with **concavity-detection branch** (returns `null`); V4-4 load-bearing JSDoc | `lib/optimizer-knee-point.ts` (new) | Sonnet | 45 min |
| **T2-F** | Knee-point tests: convex (ZDT1), concave→null, near-linear→null, knee-on-frontier property, normalize-before-distance regression | `lib/__tests__/optimizer-knee-point.test.ts` | Haiku | 30 min |
| **T2-DEMO** | `docs/demo/cooper-narrative.md` 3-pane sequence + locked demo fixture (`cooper-demo-portfolio.ts` with V4-3 provenance comment + invariant test file `cooper-demo-portfolio.invariants.test.ts`) + 200-word digest of Cooper Ch.4 bucket framing (adversarial L4) | `docs/demo/cooper-narrative.md`, `lib/__tests__/fixtures/cooper-demo-portfolio.ts`, `lib/__tests__/fixtures/cooper-demo-portfolio.invariants.test.ts`, `lib/__tests__/fixtures/cooper-demo-portfolio.snapshot.json` | **Opus** (30) + **Sonnet** (90) | 120 min |

### Phase 2 — Portfolio objective wrap

| # | Step | Files | Model | Effort |
|---|------|-------|-------|--------|
| **T2-G** | `portfolioBucketDeviation(projects, buckets)` adapter — `[verified]` Cooper Ch.4 + `[PrismOS-original]` L1 choice. Handles NaN-bucket + undefined-innovationType (V4 cross-cutting M6) | `lib/portfolio-objectives.ts` (new) | Haiku | 20 min |
| **T2-J** | Unit tests: happy/no-buckets/all-in-one/mixed/undefined-innovationType/NaN-input | `lib/__tests__/portfolio-objectives.test.ts` | Haiku | 35 min |
| **T2-K0** | Extend `lib/optimizer-types.ts`: `ParetoPointSchema`, `ParetoResultSchema` (5-state union), `ParetoDiagnosticsSchema` (HV, IGD, generations, runtimeMs, seed, normalizationBasis, kneeIsNull). Extend `ScenarioAlgorithmSchema` enum to add `'nsga2'`. Export `fundableProjects` from `lib/optimizer-milp.ts`. **V4-11 schema-migration test** with `scenarios-v0.3.0.json` fixture | `lib/optimizer-types.ts`, `lib/optimizer-milp.ts` (modify), `lib/__tests__/fixtures/scenarios-v0.3.0.json` (new) | Sonnet | 35 min |
| **T2-K** | `lib/optimizer-nsga2-portfolio.ts` — wraps NSGA-II for [maxECV, minBucketDeviation]. Reuses `fundableProjects`. Implements constraint-repair. **No greedy/MILP reference dots** (V3-5). **AbortSignal parameter** (V4-9). **Hard cap at 500 projects** (V4-18). V4-9 analytics emission. V4-4 load-bearing JSDoc on relocation rationale | New file | **Opus** | 75 min |
| **T2-L** | Portfolio-NSGA tests: empty/degenerate, MILP-on-frontier sanity (using shared `fundableProjects`), greedy-on-frontier reference, no-self-domination, mutex-honored, prereq-honored, better-project-property, runtime-perf at n=100 (<500ms local) AND **n=300 (<3000ms CI per V4-18)**, AbortSignal cancellation, hard-cap-rejection-at-501 | `lib/__tests__/optimizer-nsga2-portfolio.test.ts`, extend `lib/__tests__/fixtures/optimizer-projects.ts` | Sonnet | 105 min |

### Phase 3 — UI surface

| # | Step | Files | Model | Effort |
|---|------|-------|-------|--------|
| **T2-M** | `ParetoFrontierView.tsx` — Recharts ScatterChart with frontier line, knee star, gray dominated points, **render-mode threshold at 200 dominated→single Scatter** (V4-18), **`done.kneeIsNull===true` renders "no knee detected" message** (V3-6 + V4-4 comment), labeled greedy/MILP reference dots computed in T2-M (V3-5), distinct shapes + "Hide baselines" toggle, click → portfolio-detail panel (Sheet on `<sm` per V4-8). 5-state cascade + `done.warning`. V4-14 single-sourced disclaimer constant. Single dynamic-import boundary. **V4-9 AbortSignal + scheduler yield**. **V4-10 localStorage schema** lock. **V4-12 `<Info>` Cooper-positioning Tooltip + pareto-strings.ts** colocation. **V4-16 runId guard** for concurrent runs. **V4-7 dark-mode color matrix** with named tokens. **V4-8 `motion-safe:` prefixes + keyboard nav pattern**. **V4-19 README + CLAUDE.md + research-index links** to cooper-narrative.md | `components/scenarios/ParetoFrontierView.tsx` (new), `components/scenarios/pareto-strings.ts` (new) | Sonnet | 120 min |
| **T2-O** | Component tests: **all 5 cascade states** + `done.warning` + `done.kneeIsNull===true→no <ReferenceDot>` (V4-17); knee-disclaimer exact-string assertion (V4-14); reference-dot **numeric coordinate assertions**; toggle works; usage counter increments; **vitest-axe in light AND dark modes** (V4-7); **`prefers-reduced-motion` mocked test** (V4-8); **keyboard `userEvent.tab()` traversal** (V4-8); **mobile-layout test** (V4-8); **localStorage no-PII assertion** (V4-10); AbortSignal-on-unmount cleanup; concurrent-run runId guard; Recharts `<ResponsiveContainer>` jsdom mock setup | `components/scenarios/__tests__/ParetoFrontierView.test.tsx`, `vitest.setup.ts` (modify) | Sonnet | 120 min |
| **T2-P** | Wire into `ScenarioPageContent.tsx` directly under `<OptimizerCompareCard>` | Modify | Haiku | 15 min |

### Phase 4 — Closeout

| # | Step | Files | Model | Effort |
|---|------|-------|-------|--------|
| **T2-CI** | Add 3 CI grep scripts (V4-2) to `ci/`; wire into `package.json` `lint` script and pre-push hook | `ci/no-math-random-in-optimizer.sh`, `ci/no-cooper-misframings.sh`, `ci/check-bundle-budget.sh`, `package.json` (modify) | Haiku | 30 min |
| **T2-DOCS** | (a) Add `## Optimization framework` section to `CLAUDE.md` (V4-1); (b) create `docs/plans/index.md` (V4-6); (c) create `docs/plans/v0.4.x-deferred.md` (V4-5); (d) link `cooper-narrative.md` from README.md, CLAUDE.md, `docs/research/index.md` (V4-19); (e) `STATUS:` headers to Tier 1 + Tier 2 plans | 7 files (modify/create) | Haiku | 45 min |
| **T2-Q** | Append [0.4.0] entry to `CHANGELOG.md`; add `[Unreleased]` section pre-populated with v0.4.0.1 Risk-objective commitment + link to `v0.4.x-deferred.md`; bump version in `package.json`, `components/settings/settings-constants.ts`, `components/shared/Sidebar.tsx`; update SettingsTabs version test; update `docs/ROADMAP.md` Phase 5 note; append `work_journal_v2.md` entry | 7 files (modify) | Haiku | 35 min |
| **T2-R** | Full test suite + production build + commit chain | n/a | Haiku | 25 min |

---

## Total

| Phase | Critical-path effort | Notes |
|-------|----------------------|-------|
| Gates | 45 min (G1 longest, parallel) | T2-A starts concurrent with G1 |
| Phase 1 | T2-A + T2-B = 285min critical (others parallel; T2-DEMO parallel) | |
| Phase 2 | T2-K0 + T2-K + T2-L = 215min critical (T2-G/J parallel) | |
| Phase 3 | T2-M + T2-O + T2-P = 255min serial | |
| Phase 4 | T2-CI + T2-DOCS + T2-Q + T2-R = 135min serial (T2-CI/T2-DOCS may parallel) | |

**Wall-clock with parallelism: ~10.5-11h** (one focused day; uncomfortable).
**Wall-clock if fully serial: ~17h.**

This is **+1.5-2h vs v3** — round 3 added in-code rot-defense infrastructure (CI checks, load-bearing JSDoc, CLAUDE.md section, demo fixture invariants, dark mode + a11y + mobile). The Tier 1 lesson held: features ship best when their lock-ins live in code, not design docs.

---

## Model-tier summary (v4)

| Tier | Steps | Total min | Cost rationale |
|------|-------|-----------|----------------|
| **Opus** | T2-A, T2-K, T2-DEMO (Opus portion) | 270 | NSGA-II correctness traps + 2-obj wrap with novel constraint-repair design + Cooper-narrative framing |
| **Sonnet** | T2-B, T2-C, T2-E, T2-K0, T2-L, T2-M, T2-O, T2-DEMO (Sonnet portion), G1 | 735 | Test-shape, locked-spec UI, types extension, demo execution, expanded test coverage |
| **Haiku** | T2-D, T2-F, T2-G, T2-J, T2-P, T2-CI, T2-DOCS, T2-Q, T2-R, G2, G4 | 290 | Mechanical / verify-and-ship / pure-fixture tests / CI scripts / docs updates |

Total cost surface bumped slightly vs v3 (Sonnet +130min mostly on cross-cutting test additions; Haiku +70min on V4 docs/CI work). Opus stays concentrated on the two genuinely-novel correctness tasks.

---

## Out of scope (v0.4.0 only)

Cut from v0.4.0:

- **Risk objective** — ships as **v0.4.0.1 patch** within ~1 week (commitment tracked in `docs/plans/v0.4.x-deferred.md` per V4-5 + CHANGELOG `[Unreleased]`)
- **Projected NPVI + `calculateNpvi` `referenceDate` refactor** — v0.4.1 (own G3)
- **Parallel-coordinates SVG view** — v0.4.1 (toggle behind feature flag)
- **M-D HSO hypervolume recursion** — only if 3+-objective ships
- **30-seed Wilcoxon validation harness** — 5-seed sufficient
- **DTLZ2 reference fixtures** — ZDT1 only
- **Real-coded NSGA-II operators (SBX, polymut)** — binary uniform + bit-flip sufficient
- **Saving Pareto runs as scenarios** — needs UX design
- **Server-side `/api/dal/optimize` route** — Tier 1 stub reserves the path
- **Web Worker for NSGA-II** — only if G2 measurement triggers

**V4 explicit out-of-scope additions:**
- **Sub-360px viewport** — chart degrades to "View on larger screen" message; not actively designed for
- **Server-side telemetry of project content** — Vercel analytics receives ONLY numeric aggregate fields (runtimeMs, frontierSize, errorPhase). No PII, no portfolio data
- **i18n / localized copy** — strings colocated in `pareto-strings.ts` for future extraction; v0.4.0 ships English only

Cut indefinitely:
- Tier 3 stochastic SAA + CVaR
- NSGA-III for 5+ objectives
- Auto-apply Pareto recommendations
- Real-time interactive frontier

---

## Dark-mode color matrix (V4-7)

T2-M renders these named tokens; tokens defined in `pareto-strings.ts` or a sibling `pareto-colors.ts`:

| Token | Light | Dark | Notes |
|-------|-------|------|-------|
| `dominatedFill` | `#9CA3AF` (gray-400) | `#4B5563` (gray-600) | matches BubbleChart gridColor family |
| `frontierFill` | `#F59E0B` (amber-500) | `#FBBF24` (amber-400) | dark needs lighter for AA on `#0F172A` |
| `kneeStarFill` | `#1F2937` (gray-800) | `#F8FAFC` (slate-50) | invert for contrast |
| `frontierLine` | `#D97706` (amber-600) | `#F59E0B` (amber-500) | |
| `greedyDot` | `#475569` (slate-600) | `#94A3B8` (slate-400) | square shape |
| `milpDot` | `#10B981` (emerald-500) | `#34D399` (emerald-400) | diamond — matches OptimizerCompareCard emerald baseline |
| `tooltipBg` | tailwind `bg-background` | same | use Tailwind token, not raw |
| `disclaimerChipBg` | tailwind `bg-muted/50` | same | use Tailwind token |
| `focusRing` | `#F59E0B` (amber-500) | same | 2px outline-offset |
| `kneeStarStroke` | `#1F2937` (gray-800) | `#F8FAFC` (slate-50) | matches kneeStarFill inversion |

T2-O runs vitest-axe twice — once with default theme, once with `<ThemeProvider attribute="class" defaultTheme="dark">` wrapper.

---

## Risk register (v4 — additions only; v3 risks preserved)

| New risk | Mitigation |
|----------|------------|
| **Demo fixture mutated by "test cleanup" PR** | V4-3 invariant test + provenance comment + `// DO NOT regenerate snapshot` warning |
| **`rng` injection regressed by "simplification" PR** | V4-2 `ci/no-math-random-in-optimizer.sh` |
| **Forbidden Cooper-misframing copy slips into UI** | V4-2 `ci/no-cooper-misframings.sh` + V4-1 CLAUDE.md section |
| **Bundle bloated by greedy/MILP DRY refactor** | V4-2 `ci/check-bundle-budget.sh` + V4-4 load-bearing comment |
| **`mulberry32` "improved" silently** | V4-20 golden-value self-test |
| **kneeIsNull rendered as star by "fix the missing knee" PR** | V4-17 named test + V4-4 comment |
| **Operator order swapped by "more efficient" refactor** | V4-17 named test + V4-4 comment |
| **Pymoo fixture drifts on contributor's scipy version** | V4-15 Docker-pinned regenerate script + fixture-hash.txt |
| **localStorage counter race in multi-tab** | V4-10 append-only Date.now()-keyed entries |
| **Concurrent "Run" clicks → flickering frontiers** | V4-16 button-disabled + runId guard |
| **localStorage leaks project names in screenshot** | V4-10 schema lock + T2-O no-PII assertion |
| **Saved v0.3.0 scenarios fail to load on v0.4.0** | V4-11 migration test fixture |
| **Dark-mode unspecified colors fail WCAG** | V4-7 color matrix + dual-mode vitest-axe |
| **`prefers-reduced-motion` violation** | V4-8 `motion-safe:` + mocked test |
| **Keyboard inaccessibility (vitest-axe doesn't catch)** | V4-8 `userEvent.tab()` traversal test |
| **Mobile layout broken at sub-sm breakpoints** | V4-8 Sheet pattern + responsive tests; V4-13 sub-360px out-of-scope |
| **Production NSGA-II errors silent (no observability)** | V4-9 @vercel/analytics emission |
| **Main thread frozen during 5s NSGA-II run** | V4-9 inter-generation scheduler yield |
| **Unmount-during-run leak** | V4-9 AbortSignal parameter |
| **530-point per-Cell render stutters** | V4-18 render-mode threshold at 200 dominated |
| **Real GAC portfolios at 300+ projects untested** | V4-18 perf test at n=300 |
| **v0.4.0.1 patch commitment forgotten** | V4-5 `v0.4.x-deferred.md` ledger + CHANGELOG `[Unreleased]` + TODO marker in code |
| **`cooper-narrative.md` not discoverable** | V4-19 README + CLAUDE.md + research-index links |
| **Plan-doc `docs/plans/` graveyard (28+ files no index)** | V4-6 `index.md` + STATUS headers |
| **Design-doc-only invariants rot in 6 months** | V4-1 CLAUDE.md section + V4-4 load-bearing JSDoc |

---

## Provenance (the meta-narrative)

This plan was produced by:

1. **4 parallel research subagents** (Phase A) — JS NSGA-II ecosystem, risk-objective, knee/HV/IGD methods, Recharts patterns
2. **Plan v1 draft** — over-scoped 4-objective + parcoords + Wilcoxon
3. **Round 1 critique** (architect / scope-risk / cost-tier) — TRIM-TO-MVP + 16 changes
4. **Plan v2** — 2-objective MVP (ECV + Risk)
5. **Round 2 critique** (impl-feasibility / test-strategy / Cooper-demo audience) — caught the ECV-vs-Risk double-counting; SWAP to bucket-deviation + 16 more changes
6. **Plan v3** — 2-objective MVP (ECV + Bucket-Deviation)
7. **Round 3 critique** (adversarial / future-self / cross-cutting) — caught design-doc-only rot risk; extracted to CLAUDE.md + CI + load-bearing JSDoc + 20 changes
8. **Plan v4** — production blueprint that survives 6 months of refactors

Saving catches by round:
- **Tier 1 cycle**: "Cooper-extending framing" (architect)
- **Tier 2 v1→v2**: scope creep + over-Opus (scope-risk + cost-tier)
- **Tier 2 v2→v3**: ECV-vs-Risk double-counting (Cooper-demo audience)
- **Tier 2 v3→v4**: design-doc-only rot risk (future-self) + adversarial regression attacks (red-team) + cross-cutting gaps (dark mode, a11y, mobile, observability)

---

## Decision summary for execution

**Ship v0.4.0 as 2-objective MVP — ECV vs Bucket-Deviation** — with scatter+knee+greedy+MILP reference dots, locked Cooper-narrative demo asset, snapshot-tested + invariant-tested demo fixture. **`## Optimization framework` section in CLAUDE.md + 3 CI grep checks + load-bearing in-code JSDoc** are the rot-defense backbone. **v0.4.0.1 Risk-objective patch within ~1 week** (tracked in `v0.4.x-deferred.md`).

**Critical path: ~10.5-11h** (one focused day; uncomfortable). **Opus budget: 4.5h** on (a) NSGA-II core, (b) wrap-with-novel-constraint-repair, (c) Cooper-narrative framing. Everything else is Sonnet/Haiku against locked specs / oracle tests / Tier 1 precedent files / Cooper-already-cited adapters / mechanical CI+docs.

**The single most important framing:** v0.4.0 is plotting the bucket-vs-ECV trade-off curve Cooper has described verbally for 25 years, with rot-defenses built in so it survives a year of well-meaning refactors. That's the story; everything else is engineering to support it.
